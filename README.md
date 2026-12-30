# GOORDER — Full-Stack Project

A premium QR-based restaurant ordering system.

## Project Structure

```
goorder/
├── frontend/              # React + Vite frontend
│   ├── src/
│   │   ├── context/       # Global state (AppContext)
│   │   ├── layouts/       # Customer & Admin layouts
│   │   ├── lib/           # Utilities & API client
│   │   └── pages/
│   │       ├── admin/     # Login, Register, Dashboard, Menu, Tables, Settings
│   │       └── customer/  # LandingPage, MenuPage, Cart, Checkout, OrderStatus
│   ├── public/
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── backend/               # Node.js + Express API
│   ├── db/
│   │   ├── index.js       # Database connection (SQLite)
│   │   └── setup.js       # Schema creation & seed data
│   ├── routes/
│   │   ├── auth.routes.js       # POST /api/auth/register, /login
│   │   ├── restaurant.routes.js # GET/PUT /api/restaurant/:slug
│   │   ├── menu.routes.js       # GET/POST/PUT/DELETE /api/menu/:slug
│   │   ├── tables.routes.js     # GET/POST/DELETE /api/tables/:slug
│   │   └── orders.routes.js     # GET/POST/PUT /api/orders
│   ├── server.js          # Express app entry point
│   └── package.json
│
├── database/              # SQLite data
│   └── database.sqlite
│
├── package.json           # Root orchestrator (runs both servers)
└── README.md
```

## Getting Started

### Install all dependencies (first time only) 
```bash
npm run install:all
```

### Run in Development (starts both servers)
```bash
npm run dev
```
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3000

### Run individually
```bash
npm run start:frontend   # Frontend only
npm run start:backend    # Backend only
```
