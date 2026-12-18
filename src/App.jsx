
import React, { useState } from 'react';
import {
  Menu, X, Search, ShoppingBag, Instagram,
  MessageCircle, ChevronLeft, ArrowLeft,
  Sparkles, ShieldCheck, Truck, Headphones,
  Shirt, Watch, Dumbbell, Gem
} from 'lucide-react';

const categories = [
  { title: 'الألبسة الرجالية', subtitle: 'أناقة لكل يوم', icon: Shirt, number: '01' },
  { title: 'العطور', subtitle: 'حضور لا يُنسى', icon: Sparkles, number: '02' },
  { title: 'التجهيزات الرياضية', subtitle: 'أداء وأناقة', icon: Dumbbell, number: '03' },
  { title: 'الإكسسوارات', subtitle: 'تفاصيل تصنع الفرق', icon: Watch, number: '04' },
];

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: 'smooth'
    });
    setMenuOpen(false);
  };

  return (
    <div className="app" dir="rtl">

      <div className="top-strip">
        <span>VYRON STORE</span>
        <span className="top-message">
          اكتشف أناقتك بأسلوب مختلف
        </span>
        <span className="top-en">STYLE BEGINS HERE</span>
      </div>

      <header className="header">
        <div className="header-right">
          <button
            className="icon-button mobile-menu-button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="القائمة"
          >
            {menuOpen ? <X /> : <Menu />}
          </button>

          <a href="#home" className="brand">
            <span className="brand-name">VYRON</span>
            <span className="brand-sub">STORE</span>
          </a>
        </div>

        <nav className={`main-nav ${menuOpen ? 'nav-open' : ''}`}>
          <a href="#home" onClick={() => setMenuOpen(false)}>الرئيسية</a>
          <a href="#categories" onClick={() => setMenuOpen(false)}>الأقسام</a>
          <a href="#new-arrivals" onClick={() => setMenuOpen(false)}>أحدث المنتجات</a>
          <a href="#offers" onClick={() => setMenuOpen(false)}>العروض</a>
          <a href="#footer" onClick={() => setMenuOpen(false)}>تواصل معنا</a>
        </nav>

        <div className="header-left">
          <button
            className="icon-button"
            aria-label="البحث"
            onClick={() => setSearchOpen(!searchOpen)}
          >
            <Search />
          </button>
          <button
            className="cart-button"
            onClick={() => scrollTo('cart-info')}
            aria-label="السلة"
          >
            <ShoppingBag />
            <span>السلة</span>
          </button>
        </div>
      </header>

      {searchOpen && (
        <div className="search-panel">
          <div className="search-box">
            <Search size={19} />
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن منتج أو علامة تجارية..."
            />
            <button
              onClick={() => {
                setSearch('');
                setSearchOpen(false);
              }}
              aria-label="إغلاق البحث"
            >
              <X size={19} />
            </button>
          </div>
          <p>سيتم تفعيل البحث وربطه بالمنتجات في المرحلة القادمة.</p>
        </div>
      )}

      <main>
        <section className="hero" id="home">
          <div className="hero-decoration hero-decoration-one"></div>
          <div className="hero-decoration hero-decoration-two"></div>

          <div className="hero-content">
            <div className="hero-label">
              <span></span>
              VYRON MEN'S COLLECTION
              <span></span>
            </div>

            <h1>
              أناقتك ليست
              <br />
              <span>مجرد مظهر</span>
              <br />
              بل هويتك.
            </h1>

            <p className="hero-description">
              اكتشف عالماً من الأناقة الرجالية والتجهيزات
              المختارة بعناية لتعبّر عن شخصيتك.
            </p>

            <button
              className="primary-button"
              onClick={() => scrollTo('categories')}
            >
              اكتشف الأقسام
              <ArrowLeft size={18} />
            </button>

            <div className="hero-bottom-label">
              <span>01</span>
              <span className="hero-line"></span>
              <span>STYLE YOUR IDENTITY</span>
            </div>
          </div>

          <div className="hero-side-text">VYRON / 2026</div>
        </section>

        <section className="features">
          <div className="feature">
            <div className="feature-icon"><Truck /></div>
            <div>
              <strong>توصيل ومتابعة</strong>
              <span>متابعة طلبك والتواصل معك</span>
            </div>
          </div>

          <div className="feature">
            <div className="feature-icon"><ShieldCheck /></div>
            <div>
              <strong>تجربة موثوقة</strong>
              <span>اهتمام بتفاصيل طلبك</span>
            </div>
          </div>

          <div className="feature">
            <div className="feature-icon"><Headphones /></div>
            <div>
              <strong>خدمة العملاء</strong>
              <span>نحن هنا لمساعدتك</span>
            </div>
          </div>

          <div className="feature">
            <div className="feature-icon"><Gem /></div>
            <div>
              <strong>اختيارات مميزة</strong>
              <span>أناقة تليق بك</span>
            </div>
          </div>
        </section>

        <section className="section categories-section" id="categories">
          <div className="section-heading">
            <div>
              <span className="section-kicker">EXPLORE VYRON</span>
              <h2>تسوّق حسب <span>القسم</span></h2>
              <p>اختر ما يناسب أسلوبك من عالم فيرون.</p>
            </div>
            <span className="section-number">01 / 04</span>
          </div>

          <div className="categories-grid">
            {categories.map((category) => {
              const Icon = category.icon;
              return (
                <article className="category-card" key={category.number}>
                  <div className="category-number">{category.number}</div>
                  <div className="category-art">
                    <Icon size={48} strokeWidth={1} />
                  </div>
                  <div className="category-info">
                    <div>
                      <h3>{category.title}</h3>
                      <p>{category.subtitle}</p>
                    </div>
                    <span className="category-arrow">
                      <ChevronLeft size={20} />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="data-note">
            الأقسام الظاهرة هنا تصميم تمهيدي، وسيتم استبدالها بالأقسام
            الفعلية التي يديرها المدير من قاعدة البيانات.
          </p>
        </section>

        <section className="collection-banner" id="new-arrivals">
          <div className="collection-content">
            <span>THE VYRON EXPERIENCE</span>
            <h2>تفاصيل صغيرة،<br />أناقة كبيرة.</h2>
            <p>قريباً ستجد هنا أحدث اختياراتنا ومنتجاتنا.</p>
            <button
              className="outline-button"
              onClick={() => scrollTo('categories')}
            >
              استكشف المتجر <ArrowLeft size={17} />
            </button>
          </div>
          <div className="collection-mark">V</div>
        </section>

        <section className="section products-section" id="offers">
          <div className="section-heading">
            <div>
              <span className="section-kicker">SELECTED FOR YOU</span>
              <h2>اكتشف <span>اختياراتنا</span></h2>
              <p>سيتم عرض أحدث المنتجات والعروض الحقيقية هنا.</p>
            </div>
          </div>

          <div className="empty-products">
            <ShoppingBag size={35} strokeWidth={1} />
            <h3>قريباً في VYRON</h3>
            <p>
              نجهّز لك تجربة تسوق متكاملة.
              ستظهر المنتجات عند ربط المتجر بقاعدة البيانات.
            </p>
          </div>
        </section>

        <section className="newsletter">
          <span className="section-kicker">WELCOME TO VYRON</span>
          <h2>كن جزءاً من <span>الأناقة.</span></h2>
          <p>VYRON STORE — متجر فيرون لتجهيزات أناقة الرجال.</p>
        </section>
      </main>

      <footer className="footer" id="footer">
        <div className="footer-main">
          <div className="footer-brand">
            <div className="brand footer-logo">
              <span className="brand-name">VYRON</span>
              <span className="brand-sub">STORE</span>
            </div>
            <p>متجر فيرون لتجهيزات أناقة الرجال.</p>
            <span className="footer-motto">STYLE BEGINS WITH YOU.</span>
          </div>

          <div className="footer-links">
            <h4>روابط المتجر</h4>
            <a href="#home">الرئيسية</a>
            <a href="#categories">الأقسام</a>
            <a href="#new-arrivals">المنتجات</a>
            <a href="#offers">العروض</a>
          </div>

          <div className="footer-links" id="cart-info">
            <h4>خدمة العملاء</h4>
            <p>سيتم إضافة وسائل التواصل الرسمية هنا.</p>
            <span>تابعنا قريباً</span>
          </div>

          <div className="footer-social">
            <h4>تابع VYRON</h4>
            <div className="social-icons">
              <a href="#footer" aria-label="Instagram"><Instagram /></a>
              <a href="#footer" aria-label="WhatsApp"><MessageCircle /></a>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 VYRON STORE — جميع الحقوق محفوظة</span>
          <span>صُنع للأناقة.</span>
        </div>
      </footer>

    </div>
  );
}
