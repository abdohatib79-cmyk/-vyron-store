
import React from 'react'
import { ShoppingBag, Search, Menu, Instagram, MessageCircle } from 'lucide-react'

export default function App() {
  return (
    <div className="app">
      <header className="header">
        <button className="menu"><Menu /></button>
        <div className="logo">VYRON<span>STORE</span></div>
        <button className="cart"><ShoppingBag /></button>
      </header>

      <div className="announcement">
        VYRON — أناقتك تبدأ من هنا
      </div>

      <section className="hero">
        <p>VYRON COLLECTION</p>
        <h1>أناقة تصنع هويتك</h1>
        <span>اكتشف تشكيلتنا المختارة من الألبسة الرجالية</span>
        <button>اكتشف المنتجات</button>
      </section>

      <section className="search">
        <Search />
        <input placeholder="ابحث عن منتج..." />
      </section>

      <section className="welcome">
        <p>مرحباً بك في</p>
        <h2>VYRON STORE</h2>
        <span>تجهيزات رياضية وألبسة رجالية بتصاميم مميزة</span>
      </section>

      <footer>
        <strong>VYRON STORE</strong>
        <p>© VYRON STORE 2026</p>
        <div className="social">
          <Instagram />
          <MessageCircle />
        </div>
      </footer>
    </div>
  )
}
