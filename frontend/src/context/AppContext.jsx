import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { api } from '../lib/api';
import { API_BASE, SOCKET_URL } from '../lib/config';

const AppContext = createContext();

export function AppProvider({ children }) {
  const [restaurant, setRestaurantState] = useState(null);
  const [menu, setMenuState] = useState([]);
  const [tables, setTablesState] = useState([]);
  const [orders, setOrdersState] = useState([]);
  const [cart, setCartState] = useState([]);
  const [currentUser, setCurrentUserState] = useState(null);

  const [activeTableId, setActiveTableIdState] = useState('table-1');
  const [activeRestaurantSlug, setActiveRestaurantSlugState] = useState('');
  const activeRestaurantSlugRef = useRef('');
  useEffect(() => {
    activeRestaurantSlugRef.current = activeRestaurantSlug;
  }, [activeRestaurantSlug]);
  const [isLoading, setIsLoading] = useState(true);
  const [deliveryExecutives, setDeliveryExecutives] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [executiveLocations, setExecutiveLocations] = useState({});

  // Restore session
  useEffect(() => {
    const sessionUser = localStorage.getItem('mynu_session_user');

    if (sessionUser) {
      const user = JSON.parse(sessionUser);
      setCurrentUserState(user);

      if (user.restaurantSlug) {
        setActiveRestaurantSlugState(user.restaurantSlug);
      }
    }
  }, []);

  // Fetch initial data (with timeout to prevent black screen when backend is down)
  useEffect(() => {
    let cancelled = false;

    const fetchData = async () => {
      setIsLoading(true);

      const timeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), 8000)
      );

      try {
        if (activeRestaurantSlug) {
          const dataPromise = Promise.all([
            api.getRestaurant(activeRestaurantSlug).catch(() => null),
            api.getMenu(activeRestaurantSlug).catch(() => []),
            api.getTables(activeRestaurantSlug).catch(() => []),
            api.getOrders(activeRestaurantSlug).catch(() => [])
          ]);

          const [restData, menuData, tablesData, ordersData] = await Promise.race([dataPromise, timeout]);

          if (!cancelled) {
            setRestaurantState(restData);
            setMenuState(menuData);
            setTablesState(tablesData);
            setOrdersState(ordersData);
          }
        }
      } catch (err) {
        if (!cancelled && err.message === 'timeout') {
          console.warn('Initial data fetch timed out — backend may be unavailable');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchData();
    return () => { cancelled = true; };
  }, [activeRestaurantSlug]);

  const setRestaurant = async (data) => {
    setRestaurantState(prev => prev ? { ...prev, ...data } : prev);
    try {
      if (restaurant) {
        const res = await api.updateRestaurant(restaurant.slug, data);
        if (res?.restaurant) {
          setRestaurantState(res.restaurant);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const setCurrentUser = (data, extras = {}) => {
    const storeData = data ? { ...data, ...extras } : null;
    setCurrentUserState(storeData);

    if (storeData) {
      localStorage.setItem(
        'mynu_session_user',
        JSON.stringify(storeData)
      );

      if (storeData.restaurantSlug) {
        setActiveRestaurantSlugState(storeData.restaurantSlug);
      }
    } else {
      localStorage.removeItem('mynu_session_user');
    }
  };

  const setActiveTableId = (val) =>
    setActiveTableIdState(val);

  const setActiveRestaurantSlug = (val) =>
    setActiveRestaurantSlugState(val);

  // =========================
  // AUTH FUNCTIONS
  // =========================

  const registerOwner = async (
    restaurantName,
    email,
    password,
    otp
  ) => {
    const result = await api.register(
      restaurantName,
      email,
      password,
      otp
    );

    if (result?.user) {
      setCurrentUser(result.user, {
        token: result.token,
        refreshToken: result.refreshToken,
      });
    }

    return result;
  };

  const loginOwner = async (
    email,
    password
  ) => {
    const result = await api.login(
      email,
      password
    );

    if (result?.user) {
      setCurrentUser(result.user, {
        token: result.token,
        refreshToken: result.refreshToken,
      });
    }

    return result;
  };

  const loginWithGoogle = async (credential) => {
    const result = await api.googleLogin(credential);

    if (result?.user) {
      setCurrentUser(result.user, {
        token: result.token,
        refreshToken: result.refreshToken,
      });
    }

    return result;
  };

  // SOCKET
  const socketRef = useRef(null);

  useEffect(() => {
    if (socketRef.current) return;

    const socket = io(SOCKET_URL);

    socketRef.current = socket;

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Order updates (customer single-order room + admin real-time dashboard)
  useEffect(() => {
    const socket = socketRef.current;

    if (!socket) return;

    const statusHandler = (data) => {
      if (data?.orderId && data?.status) {
        setOrdersState((prev) =>
          prev.map((o) =>
            o.id === data.orderId
              ? { ...o, status: data.status }
              : o
          )
        );
      }
    };

    const orderUpdateHandler = (data) => {
      const currentSlug = activeRestaurantSlugRef.current;
      if (data?.type === 'deleted' && data?.orderId) {
        if (!currentSlug || !data.restaurantSlug || data.restaurantSlug === currentSlug) {
          setOrdersState((prev) => prev.filter((o) => o.id !== data.orderId));
        }
        return;
      }

      if ((data?.type === 'new' || data?.type === 'status') && data?.order) {
        if (currentSlug && data.order.restaurantSlug && data.order.restaurantSlug !== currentSlug) {
          return;
        }
        setOrdersState((prev) => {
          const exists = prev.some((o) => o.id === data.order.id);
          if (exists) {
            return prev.map((o) => (o.id === data.order.id ? data.order : o));
          }
          return [data.order, ...prev];
        });
      }
    };

    socket.on('order-status-update', statusHandler);
    socket.on('order-update', orderUpdateHandler);

    return () => {
      socket.off('order-status-update', statusHandler);
      socket.off('order-update', orderUpdateHandler);
    };
  }, []);

  // Delivery updates
  useEffect(() => {
    const socket = socketRef.current;

    if (!socket) return;

    const handler = (data) => {
      if (data?.orderId) {
        setDeliveries((prev) =>
          prev.map((d) =>
            d.orderId === data.orderId
              ? { ...d, ...data }
              : d
          )
        );
      }
    };

    socket.on('delivery-update', handler);

    return () =>
      socket.off('delivery-update', handler);
  }, []);

  // Executive location
  useEffect(() => {
    const socket = socketRef.current;

    if (!socket) return;

    const handler = (data) => {
      if (data?.executiveId) {
        setExecutiveLocations((prev) => ({
          ...prev,
          [data.executiveId]: {
            lat: data.lat,
            lng: data.lng,
            updatedAt: Date.now()
          }
        }));
      }
    };

    socket.on('executive-location', handler);

    return () =>
      socket.off('executive-location', handler);
  }, []);

  const joinOrderRoom = (orderId) => {
    socketRef.current?.emit(
      'join-order',
      orderId
    );
  };

  const callStaff = async (
    service = 'assistance'
  ) => {
    if (!restaurant) return;

    try {
      const token = localStorage.getItem(`table_token_${restaurant.slug}_${activeTableId}`);
      const tableObj = tables.find(t => t.id === activeTableId);
      const resolvedTableName = tableObj?.name || `Table ${activeTableId?.replace('table-', '') || '?'}`;
      await api.addWaiterRequest(
        restaurant.slug,
        {
          tableId: activeTableId,
          tableName: resolvedTableName,
          service,
          status: 'pending',
          time: 'just now'
        },
        token
      );
    } catch (err) {
      console.error(err);
    }
  };

  // =========================
  // CART
  // =========================
  const addToCart = (item, quantity = 1) => {
    setCartState((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) =>
          i.id === item.id ? { ...i, quantity: i.quantity + quantity } : i
        );
      }
      return [...prev, { ...item, quantity }];
    });
  };

  const removeFromCart = (itemId) => {
    setCartState((prev) => prev.filter((i) => i.id !== itemId));
  };

  const updateCartQty = (itemId, qty) => {
    if (qty <= 0) return removeFromCart(itemId);
    setCartState((prev) => prev.map((i) => (i.id === itemId ? { ...i, quantity: qty } : i)));
  };

  const clearCart = () => setCartState([]);

  // =========================
  // ORDERS
  // =========================
  const placeOrder = async (customerData) => {
    if (!restaurant) return;
    const orderId = `ORD-${Math.floor(1000 + Math.random() * 9000)}`;
    const orderType = customerData.orderType || 'dine-in';
    const deliveryFee = orderType === 'delivery' ? 30 : 0;
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const tax = Number(((subtotal * restaurant.taxRate) / 100).toFixed(2));
    const serviceCharge = restaurant.serviceCharge || 0;
    const total = Number((subtotal + tax + serviceCharge + deliveryFee).toFixed(2));

    const newOrder = {
      id: orderId,
      restaurantSlug: restaurant.slug,
      tableId: customerData.tableId,
      customerName: customerData.name,
      customerPhone: customerData.phone,
      items: cart.map(i => ({ id: i.id, name: i.name, price: i.price, quantity: i.quantity })),
      subtotal,
      tax,
      serviceCharge,
      deliveryFee,
      total,
      orderType,
      deliveryAddress: customerData.deliveryAddress || '',
      deliveryInstructions: customerData.deliveryInstructions || '',
      status: 'pending_payment',
      timestamp: new Date().toISOString(),
    };

    try {
      const token = localStorage.getItem(`table_token_${restaurant.slug}_${activeTableId}`);
      const res = await api.placeOrder(newOrder, token);
      const createdOrder = res?.order || newOrder;
      setOrdersState((prev) => {
        if (prev.some((o) => o.id === createdOrder.id)) {
          return prev.map((o) => (o.id === createdOrder.id ? createdOrder : o));
        }
        return [createdOrder, ...prev];
      });
      clearCart();
      return createdOrder.id || orderId;
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const confirmOrderPayment = async (orderId, paymentMethod) => {
    const slug = restaurant?.slug || activeRestaurantSlug;
    const token = slug ? localStorage.getItem(`table_token_${slug}_${activeTableId}`) : null;
    const res = await api.confirmOrderPayment(orderId, paymentMethod, token);
    if (res?.order) {
      setOrdersState((prev) => {
        const exists = prev.some((o) => o.id === res.order.id);
        return exists
          ? prev.map((o) => (o.id === res.order.id ? res.order : o))
          : [res.order, ...prev];
      });
    }
    return res;
  };

  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      const res = await api.updateOrderStatus(orderId, newStatus);
      setOrdersState((prev) =>
        prev.map((o) => (o.id === orderId ? (res?.order || { ...o, status: newStatus }) : o))
      );
      return res;
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const deleteOrder = async (orderId) => {
    try {
      await api.deleteOrder(orderId);
      setOrdersState((prev) => prev.filter((o) => o.id !== orderId));
    } catch (err) {
      console.error(err);
    }
  };

  // =========================
  // MENU
  // =========================
  const addMenuItem = async (item) => {
    try {
      const res = await api.addMenuItem(activeRestaurantSlug, item);
      const newItem = { ...item, id: res.id, rating: 5.0, reviews: 0 };
      setMenuState((prev) => [...prev, newItem]);
    } catch (err) {
      console.error(err);
    }
  };

  const updateMenuItem = async (updatedItem) => {
    try {
      await api.updateMenuItem(updatedItem.id, updatedItem);
      setMenuState((prev) => prev.map((i) => (i.id === updatedItem.id ? updatedItem : i)));
    } catch (err) {
      console.error(err);
    }
  };

  const deleteMenuItem = async (itemId) => {
    try {
      await api.deleteMenuItem(itemId);
      setMenuState((prev) => prev.filter((i) => i.id !== itemId));
    } catch (err) {
      console.error(err);
    }
  };

  // =========================
  // TABLES
  // =========================
  const addTable = async (tableName) => {
    try {
      const res = await api.addTable(activeRestaurantSlug, tableName);
      setTablesState((prev) => [...prev, { id: res.id, name: res.name, token: res.token }]);
      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  // =========================
  // AUTH
  // =========================
  const logoutOwner = () => {
    setCurrentUserState(null);
    setActiveRestaurantSlugState('');
    localStorage.removeItem('mynu_session_user');
  };

  // =========================
  // DELIVERY
  // =========================
  const fetchDeliveryExecutives = async () => {
    try {
      const data = await api.getDeliveryExecutives(activeRestaurantSlug);
      setDeliveryExecutives(data);
    } catch (err) { console.error(err); }
  };

  const addDeliveryExecutive = async (data) => {
    try {
      const res = await api.addDeliveryExecutive(activeRestaurantSlug, data);
      if (res.success) setDeliveryExecutives((prev) => [...prev, res.executive]);
      return res;
    } catch (err) { console.error(err); return null; }
  };

  const updateDeliveryExecutive = async (id, data) => {
    try {
      const res = await api.updateDeliveryExecutive(activeRestaurantSlug, id, data);
      if (res.success) setDeliveryExecutives((prev) => prev.map(e => e.id === id ? res.executive : e));
      return res;
    } catch (err) { console.error(err); return null; }
  };

  const deleteDeliveryExecutive = async (id) => {
    try {
      const res = await api.deleteDeliveryExecutive(activeRestaurantSlug, id);
      if (res.success) setDeliveryExecutives((prev) => prev.filter(e => e.id !== id));
      return res;
    } catch (err) { console.error(err); return null; }
  };

  const fetchDeliveries = async () => {
    try {
      const data = await api.getDeliveries(activeRestaurantSlug);
      setDeliveries(data);
    } catch (err) { console.error(err); }
  };

  const assignDelivery = async (data) => {
    try {
      const res = await api.assignDelivery(data);
      if (res.success) {
        setDeliveries((prev) => {
          const idx = prev.findIndex(d => d.orderId === res.delivery.orderId);
          if (idx >= 0) {
            const updated = [...prev];
            updated[idx] = res.delivery;
            return updated;
          }
          return [res.delivery, ...prev];
        });
      }
      return res;
    } catch (err) { console.error(err); return null; }
  };

  const updateDeliveryStatus = async (data) => {
    try {
      const res = await api.updateDeliveryStatus(data);
      if (res.success) {
        setDeliveries((prev) => prev.map(d => d.orderId === data.orderId ? res.delivery : d));
      }
      return res;
    } catch (err) { console.error(err); return null; }
  };

  const simulateDeliveryOrder = async (data) => {
    if (!restaurant) return;
    try {
      const res = await api.simulateDeliveryOrder(restaurant.slug, data);
      return res;
    } catch (err) { console.error(err); return null; }
  };

  return (
    <AppContext.Provider
      value={{
        restaurant,
        setRestaurant,

        menu,
        tables,
        orders,
        setOrders: setOrdersState,

        cart,
        setCartState,
        addToCart,
        removeFromCart,
        updateCartQty,
        clearCart,

        currentUser,
        setCurrentUser,

        registerOwner,
        loginOwner,
        loginWithGoogle,
        logoutOwner,

        activeTableId,
        setActiveTableId,

        activeRestaurantSlug,
        setActiveRestaurantSlug,

        isLoading,

        callStaff,
        joinOrderRoom,

        deliveryExecutives,
        deliveries,
        executiveLocations,

        placeOrder,
        confirmOrderPayment,
        updateOrderStatus,
        deleteOrder,

        addMenuItem,
        updateMenuItem,
        deleteMenuItem,

        addTable,

        fetchDeliveryExecutives,
        addDeliveryExecutive,
        updateDeliveryExecutive,
        deleteDeliveryExecutive,
        fetchDeliveries,
        assignDelivery,
        updateDeliveryStatus,
        simulateDeliveryOrder
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}