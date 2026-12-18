
import React, { useEffect, useMemo, useState } from 'react';
import {
  Menu, X, Search, ShoppingBag, Instagram,
  MessageCircle, ChevronLeft, ArrowLeft,
  Sparkles, ShieldCheck, Truck, Headphones,
  Shirt, Watch, Dumbbell, Gem, RefreshCw
} from 'lucide-react';
import { supabase } from './supabase.js';

const getCategoryIcon = (name = '') => {
  const value = name.toLowerCase();

  if (value.includes('عطر')) return Sparkles;
  if (value.includes('رياض')) return Dumbbell;
  if (value.includes('إكسسوار') || value.includes('اكسسوار')) return Watch;
  if (value.includes('ملابس') || value.includes('ألبس')) return Shirt;

  return Gem;
};

const isDiscountActive = (product) => {
  if (!product.discount_active || product.discount_price == null) {
    return false;
  }

  if (!product.discount_end) return true;

  return new Date(product.discount_end) >= new Date();
};

const formatPrice = (price) => {
  return `${Number(price).toLocaleString('en-US', {
    maximumFractionDigits: 2
  })} $`;
};

const getErrorMessage = (error) => {
  if (!error) return 'خطأ غير معروف';

  const message = error.message || error.details || error.hint || 'خطأ غير معروف';
  const code = error.code ? ` | الرمز: ${error.code}` : '';
  const details = error.details ? ` | التفاصيل: ${error.details}` : '';
  const hint = error.hint ? ` | اقتراح: ${error.hint}` : '';

  return `${message}${code}${details}${hint}`;
};

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');

  const [categories, setCategories] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [products, setProducts] = useState([]);

  const [selectedCategory, setSelectedCategory] = useState(null);

  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);

  const [categoriesError, setCategoriesError] = useState('');
  const [productsError, setProductsError] = useState('');

  const [refreshing, setRefreshing] = useState(false);

  const loadStoreData = async () => {
    setCategoriesLoading(true);
    setProductsLoading(true);
    setCategoriesError('');
    setProductsError('');

    try {
      const [categoriesResult, productsResult] = await Promise.all([
        supabase
          .from('categories')
          .select('id, parent_id, name, image_url, sort_order, visible')
          .eq('visible', true)
          .order('sort_order', { ascending: true }),

        supabase
          .from('products')
          .select(`
            id,
            category_id,
            name,
            description,
            image_url,
            price,
            ask_price,
            sizes,
            colors,
            discount_active,
            discount_price,
            discount_end,
            views_count,
            cart_count,
            created_at
          `)
          .eq('visible', true)
          .order('created_at', { ascending: false })
      ]);

      if (categoriesResult.error) {
        console.error('VYRON categories error:', categoriesResult.error);

        setCategoriesError(
          `خطأ تحميل الأقسام: ${getErrorMessage(categoriesResult.error)}`
        );

        setCategories([]);
        setAllCategories([]);
      } else {
        const rows = categoriesResult.data || [];
        setAllCategories(rows);
        setCategories(rows.filter((item) => !item.parent_id));
      }

      if (productsResult.error) {
        console.error('VYRON products error:', productsResult.error);

        setProductsError(
          `خطأ تحميل المنتجات: ${getErrorMessage(productsResult.error)}`
        );

        setProducts([]);
      } else {
        setProducts(productsResult.data || []);
      }
    } catch (error) {
      console.error('VYRON connection error:', error);

      const message = getErrorMessage(error);

      setCategoriesError(`خطأ الاتصال أثناء تحميل الأقسام: ${message}`);
      setProductsError(`خطأ الاتصال أثناء تحميل المنتجات: ${message}`);

      setCategories([]);
      setAllCategories([]);
      setProducts([]);
    } finally {
      setCategoriesLoading(false);
      setProductsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadStoreData();
  }, []);

  const selectedCategoryIds = useMemo(() => {
    if (!selectedCategory) return [];

    const childIds = allCategories
      .filter((item) => item.parent_id === selectedCategory)
      .map((item) => item.id);

    return [selectedCategory, ...childIds];
  }, [selectedCategory, allCategories]);

  const searchedProducts = useMemo(() => {
    let result = [...products];

    if (selectedCategory) {
      result = result.filter((product) =>
        selectedCategoryIds.includes(product.category_id)
      );
    }

    if (search.trim()) {
      const term = search.trim().toLowerCase();

      result = result.filter((product) =>
        (product.name || '').toLowerCase().includes(term)
      );
    }

    return result;
  }, [products, selectedCategory, selectedCategoryIds, search]);

  const latestProducts = searchedProducts.slice(0, 8);

  const offerProducts = products
    .filter(isDiscountActive)
    .slice(0, 8);

  const selectedCategoryData = allCategories.find(
    (item) => item.id === selectedCategory
  );

  const selectedSubcategories = allCategories.filter(
    (item) => item.parent_id === selectedCategory
  );

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: 'smooth'
    });
    setMenuOpen(false);
  };

  const selectCategory = (id) => {
    setSelectedCategory(id);
    setSearch('');
    scrollTo('new-arrivals');
  };

  const clearCategory = () => {
    setSelectedCategory(null);
    setSearch('');
  };

  const refreshData = async () => {
    setRefreshing(true);
    await loadStoreData();
  };

  const renderProduct = (product) => {
    const discounted = isDiscountActive(product);
    const currentPrice = discounted
      ? product.discount_price
      : product.price;

    return (
      <article className="vyron-product-card" key={product.id}>
        <div className="vyron-product-image">
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              loading="lazy"
            />
          ) : (
            <div className="vyron-no-image">
              <ShoppingBag size={34} strokeWidth={1} />
              <span>VYRON</span>
            </div>
          )}

          {discounted && (
            <span className="vyron-discount-badge">عرض خاص</span>
          )}
        </div>

        <div className="vyron-product-info">
          <h3>{product.name}</h3>

          <p className="vyron-product-description">
            {product.description || ''}
          </p>

          <div className="vyron-product-price">
            {product.ask_price ? (
              <span className="vyron-ask-price">استفسر عن السعر</span>
            ) : (
              <>
                {discounted && (
                  <span className="vyron-old-price">
                    {formatPrice(product.price)}
                  </span>
                )}

                <strong>{formatPrice(currentPrice)}</strong>
              </>
            )}
          </div>

          {product.sizes?.length > 0 && (
            <div className="vyron-product-options">
              <span>المقاسات:</span>
              {product.sizes.slice(0, 5).join(' - ')}
            </div>
          )}

          {product.colors?.length > 0 && (
            <div className="vyron-product-options">
              <span>الألوان:</span>
              {product.colors.slice(0, 4).join(' - ')}
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="app" dir="rtl">

      <style>{`
        .vyron-status {
          padding: 25px 15px;
          text-align: center;
          color: #aaa;
          font-size: 13px;
          background: #101010;
          border: 1px solid rgba(255,255,255,.08);
          margin-top: 15px;
          overflow-wrap: anywhere;
          line-height: 1.9;
        }

        .vyron-status button {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          margin-top: 12px;
          padding: 9px 16px;
          color: #111;
          background: var(--gold);
          border: 0;
          font-weight: 800;
        }

        .vyron-subcategories {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin: -15px 0 25px;
        }

        .vyron-subcategory {
          border: 1px solid rgba(198,166,106,.4);
          color: #c6a66a;
          background: #151515;
          padding: 9px 15px;
          font-size: 12px;
          cursor: pointer;
        }

        .vyron-subcategory.active,
        .vyron-subcategory:hover {
          color: #111;
          background: #c6a66a;
        }

        .vyron-clear-category {
          border: 1px solid #555;
          color: #ddd;
          background: transparent;
          padding: 9px 15px;
          font-size: 12px;
          cursor: pointer;
        }

        .vyron-category-card {
          cursor: pointer;
          text-align: right;
          color: inherit;
          font: inherit;
        }

        .vyron-category-card.selected {
          border-color: var(--gold);
        }

        .vyron-category-image {
          width: 100%;
          height: 95px;
          object-fit: contain;
          margin: 12px 0;
        }

        .vyron-products-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 17px;
          margin-top: 25px;
        }

        .vyron-product-card {
          min-width: 0;
          overflow: hidden;
          background: linear-gradient(145deg, #1b1b1b, #101010);
          border: 1px solid rgba(255,255,255,.09);
          transition: .25s;
        }

        .vyron-product-card:hover {
          border-color: var(--gold);
          transform: translateY(-4px);
        }

        .vyron-product-image {
          position: relative;
          height: 230px;
          background: #181818;
          overflow: hidden;
        }

        .vyron-product-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }

        .vyron-no-image {
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          color: var(--gold);
          opacity: .65;
        }

        .vyron-no-image span {
          font-family: Arial, sans-serif;
          letter-spacing: 4px;
          font-size: 11px;
        }

        .vyron-discount-badge {
          position: absolute;
          top: 12px;
          right: 12px;
          padding: 5px 9px;
          color: #111;
          background: var(--gold);
          font-size: 10px;
          font-weight: 800;
        }

        .vyron-product-info {
          padding: 15px;
        }

        .vyron-product-info h3 {
          color: #eee;
          font-size: 14px;
          margin-bottom: 7px;
        }

        .vyron-product-description {
          color: #999;
          font-size: 11px;
          line-height: 1.8;
          min-height: 38px;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .vyron-product-price {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 9px;
          margin-top: 13px;
        }

        .vyron-product-price strong,
        .vyron-ask-price {
          color: var(--gold);
          font-size: 14px;
          font-weight: 800;
        }

        .vyron-old-price {
          color: #777;
          text-decoration: line-through;
          font-size: 11px;
        }

        .vyron-product-options {
          margin-top: 9px;
          color: #aaa;
          font-size: 10px;
          line-height: 1.7;
        }

        .vyron-product-options span {
          color: var(--gold);
          margin-left: 5px;
        }

        .vyron-section-action {
          border: 1px solid #555;
          color: var(--gold);
          background: transparent;
          padding: 8px 13px;
          cursor: pointer;
          font-size: 11px;
        }

        @media (max-width: 1000px) {
          .vyron-products-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 700px) {
          .vyron-product-image {
            height: 175px;
          }

          .vyron-product-info {
            padding: 11px;
          }

          .vyron-product-info h3 {
            font-size: 12px;
          }

          .vyron-products-grid {
            gap: 10px;
          }
        }
      `}</style>

      <div className="top-strip">
        <span>VYRON STORE</span>
        <span className="top-message">اكتشف أناقتك بأسلوب مختلف</span>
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
              onChange={(e) => {
                setSearch(e.target.value);
                setSelectedCategory(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') scrollTo('new-arrivals');
              }}
              placeholder="ابحث عن اسم المنتج..."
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

          <p>اكتب اسم المنتج للبحث ضمن المنتجات المتاحة.</p>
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

            <span className="section-number">
              {String(categories.length).padStart(2, '0')} CATEGORIES
            </span>
          </div>

          {categoriesLoading ? (
            <div className="vyron-status">جارٍ تحميل الأقسام...</div>
          ) : categoriesError ? (
            <div className="vyron-status">
              {categoriesError}
              <br />
              <button onClick={refreshData} disabled={refreshing}>
                <RefreshCw size={15} />
                إعادة المحاولة
              </button>
            </div>
          ) : categories.length === 0 ? (
            <div className="vyron-status">
              لا توجد أقسام ظاهرة حالياً.
            </div>
          ) : (
            <div className="categories-grid">
              {categories.map((category, index) => {
                const Icon = getCategoryIcon(category.name);

                return (
                  <button
                    className={`category-card vyron-category-card ${
                      selectedCategory === category.id ? 'selected' : ''
                    }`}
                    key={category.id}
                    onClick={() => selectCategory(category.id)}
                  >
                    <div className="category-number">
                      {String(index + 1).padStart(2, '0')}
                    </div>

                    {category.image_url ? (
                      <img
                        className="vyron-category-image"
                        src={category.image_url}
                        alt={category.name}
                        loading="lazy"
                      />
                    ) : (
                      <div className="category-art">
                        <Icon size={48} strokeWidth={1} />
                      </div>
                    )}

                    <div className="category-info">
                      <div>
                        <h3>{category.name}</h3>
                        <p>اكتشف منتجات القسم</p>
                      </div>

                      <span className="category-arrow">
                        <ChevronLeft size={20} />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {selectedCategory && (
            <div className="vyron-subcategories">
              <button
                className="vyron-clear-category"
                onClick={clearCategory}
              >
                عرض كل المنتجات
              </button>

              {selectedSubcategories.map((sub) => (
                <button
                  className={`vyron-subcategory ${
                    selectedCategory === sub.id ? 'active' : ''
                  }`}
                  key={sub.id}
                  onClick={() => setSelectedCategory(sub.id)}
                >
                  {sub.name}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="collection-banner">
          <div className="collection-content">
            <span>THE VYRON EXPERIENCE</span>
            <h2>تفاصيل صغيرة،<br />أناقة كبيرة.</h2>
            <p>اختيارات مميزة من عالم الأناقة الرجالية.</p>

            <button
              className="outline-button"
              onClick={() => scrollTo('new-arrivals')}
            >
              استكشف المتجر <ArrowLeft size={17} />
            </button>
          </div>

          <div className="collection-mark">V</div>
        </section>

        <section className="section products-section" id="new-arrivals">
          <div className="section-heading">
            <div>
              <span className="section-kicker">SELECTED FOR YOU</span>

              <h2>
                {selectedCategoryData
                  ? selectedCategoryData.name
                  : search.trim()
                    ? 'نتائج البحث'
                    : 'اكتشف '}
                {!selectedCategory && !search.trim() && <span>اختياراتنا</span>}
              </h2>

              <p>
                {search.trim()
                  ? `نتائج البحث عن: ${search}`
                  : 'أحدث المنتجات المختارة من متجر VYRON.'}
              </p>
            </div>

            {selectedCategory && (
              <button
                className="vyron-section-action"
                onClick={clearCategory}
              >
                عرض الكل
              </button>
            )}
          </div>

          {productsLoading ? (
            <div className="vyron-status">جارٍ تحميل المنتجات...</div>
          ) : productsError ? (
            <div className="vyron-status">
              {productsError}
              <br />
              <button onClick={refreshData} disabled={refreshing}>
                <RefreshCw size={15} />
                إعادة المحاولة
              </button>
            </div>
          ) : latestProducts.length === 0 ? (
            <div className="empty-products">
              <ShoppingBag size={35} strokeWidth={1} />
              <h3>
                {search.trim()
                  ? 'لم نعثر على منتجات مطابقة'
                  : 'لا توجد منتجات حالياً'}
              </h3>
              <p>
                {search.trim()
                  ? 'تأكد من كتابة اسم المنتج بشكل صحيح.'
                  : 'ستظهر المنتجات هنا عند إضافتها وإظهارها من لوحة الإدارة.'}
              </p>

              {(search.trim() || selectedCategory) && (
                <button
                  className="outline-button"
                  onClick={clearCategory}
                >
                  عرض جميع المنتجات
                </button>
              )}
            </div>
          ) : (
            <div className="vyron-products-grid">
              {latestProducts.map(renderProduct)}
            </div>
          )}
        </section>

        <section className="section products-section" id="offers">
          <div className="section-heading">
            <div>
              <span className="section-kicker">SPECIAL OFFERS</span>
              <h2>عروض <span>VYRON</span></h2>
              <p>المنتجات التي عليها خصومات فعالة حالياً.</p>
            </div>
          </div>

          {productsLoading ? (
            <div className="vyron-status">جارٍ تحميل العروض...</div>
          ) : productsError ? (
            <div className="vyron-status">
              {productsError}
              <br />
              <button onClick={refreshData} disabled={refreshing}>
                <RefreshCw size={15} />
                إعادة المحاولة
              </button>
            </div>
          ) : offerProducts.length === 0 ? (
            <div className="empty-products">
              <Gem size={35} strokeWidth={1} />
              <h3>لا توجد عروض حالياً</h3>
              <p>ستظهر هنا المنتجات التي عليها خصومات فعالة.</p>
            </div>
          ) : (
            <div className="vyron-products-grid">
              {offerProducts.map(renderProduct)}
            </div>
          )}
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
