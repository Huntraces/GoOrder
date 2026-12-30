import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

const MALE_AVATARS = [
  'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?w=150&q=80',
  'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=150&q=80',
  'https://images.unsplash.com/photo-1556157382-97eda2d62296?w=150&q=80',
  'https://images.unsplash.com/photo-1560252829-804f1aedf1be?w=150&q=80',
  'https://images.unsplash.com/photo-1618077369023-55e6c31a6c60?w=150&q=80',
  'https://images.unsplash.com/photo-1599566150163-29194dcaad36?w=150&q=80',
  'https://images.unsplash.com/photo-1596854407944-bf87f85f7a2c?w=150&q=80',
  'https://images.unsplash.com/photo-1568602471122-7832951cc4c5?w=150&q=80',
  'https://images.unsplash.com/photo-1621607512214-68297480165e?w=150&q=80',
  'https://images.unsplash.com/photo-1564564321837-a57b7070ac4f?w=150&q=80',
  'https://images.unsplash.com/photo-1580518324671-9c3e9cfc6d2a?w=150&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&q=80',
];

const FEMALE_AVATARS = [
  'https://images.unsplash.com/photo-1580618672591-eb180b1a973f?w=150&q=80',
  'https://images.unsplash.com/photo-1594744803329-e58b31de8bf5?w=150&q=80',
  'https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?w=150&q=80',
  'https://images.unsplash.com/photo-1597225245958-8ff10f59f3ed?w=150&q=80',
  'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&q=80',
  'https://images.unsplash.com/photo-1592621385612-4d7129426394?w=150&q=80',
  'https://images.unsplash.com/photo-1605882174158-1fe74f52b9f6?w=150&q=80',
  'https://images.unsplash.com/photo-1573497491765-dccce02b29df?w=150&q=80',
  'https://images.unsplash.com/photo-1560253023-3ec5d502959f?w=150&q=80',
  'https://images.unsplash.com/photo-1607990281513-2c110a25bd8c?w=150&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&q=80',
  'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&q=80',
];

const FEMININE_ENDINGS = ['a', 'e', 'i', 'y', 'ah', 'na', 'sha', 'ta', 'ra', 'la', 'ma', 'ka', 'ja', 'ti', 'ni', 'li', 'mi', 'ri', 'vi', 'ya', 'yaa', 'ita', 'ina', 'ika', 'ima', 'tha', 'dha'];
const MASCULINE_ENDINGS = ['n', 'r', 'd', 'k', 't', 'l', 'j', 'v', 'sh', 'nk', 'nt', 'nd', 'rg', 'rj', 'bh', 'an', 'en', 'on', 'in', 'un', 'aj', 'av', 'ee', 'oo', 'er', 'or', 'ar', 'u', 'h'];

const KNOWN_MALE = ['ram', 'shyam', 'rahul', 'rohit', 'amit', 'sunil', 'vijay', 'ajay', 'raj', 'arjun', 'karan', 'arav', 'vivaan', 'adi', 'vikram', 'suresh', 'mahesh', 'dinesh', 'rishi', 'manoj', 'naveen', 'deepak', 'pankaj', 'sanjay', 'ankit', 'gaurav', 'sachin', 'akshay', 'pratik', 'sagar', 'harsh', 'mohit', 'avi', 'pranav', 'kunal', 'siddharth', 'abhishek', 'vivek', 'prashant', 'rajesh', 'mukesh', 'jatin', 'kaushik', 'navin', 'dipak', 'dev', 'samir', 'sahil', 'rakesh', 'bharat', 'sohan', 'mohan', 'krishna', 'govind', 'lalit', 'bimal', 'kamal', 'hemant', 'yogesh', 'nilesh', 'shailesh'];
const KNOWN_FEMALE = ['sita', 'radha', 'priya', 'neha', 'pooja', 'rani', 'anita', 'sunita', 'geeta', 'seema', 'reena', 'meena', 'kavita', 'nita', 'ravi', 'jyoti', 'shanti', 'devi', 'lakshmi', 'durga', 'kali', 'parvati', 'saroj', 'nirmala', 'kamala', 'padma', 'shobha', 'mala', 'usha', 'asha', 'bhavna', 'chandni', 'komal', 'shweta', 'shilpa', 'sonal', 'smita', 'tulsi', 'ganga', 'yamuna', 'nandini', 'ananya', 'ishita', 'kriti', 'prachi', 'tanvi', 'divya', 'aparna', 'deepika', 'anushka', 'pallavi', 'supriya'];

function hashName(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash);
}

function detectGender(name) {
  if (!name || !name.trim()) return 'female';
  const clean = name.trim().toLowerCase();
  const first = clean.split(/\s+/)[0];

  if (KNOWN_MALE.includes(first)) return 'male';
  if (KNOWN_FEMALE.includes(first)) return 'female';

  for (const ending of MASCULINE_ENDINGS) {
    if (first.endsWith(ending)) return 'male';
  }
  for (const ending of FEMININE_ENDINGS) {
    if (first.endsWith(ending)) return 'female';
  }
  return hashName(first) % 2 === 0 ? 'female' : 'male';
}

export function getAvatarUrl(name) {
  const gender = detectGender(name);
  const pool = gender === 'male' ? MALE_AVATARS : FEMALE_AVATARS;
  const index = hashName(name || '?') % pool.length;
  return pool[index];
}

export function getAvatarColors(name) {
  const colors = [
    ['#FF6B6B', '#EE5A24'], ['#FF8A65', '#FF5E00'], ['#FECA57', '#F0932B'],
    ['#48DBFB', '#0ABDE3'], ['#FF9FF3', '#F368E0'], ['#54A0FF', '#2E86DE'],
    ['#5F27CD', '#341F97'], ['#1DD1A1', '#10AC84'], ['#00D2D3', '#00A3A4'],
    ['#C44569', '#E66767'], ['#F8A5C2', '#F190B0'], ['#778BEB', '#546DE5'],
  ];
  return colors[hashName(name || '?') % colors.length];
}

export function getInitials(name) {
  if (!name || !name.trim()) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}
