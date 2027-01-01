import React, { useEffect, useMemo, useState } from 'react';
import {
  Menu, X, Search, ShoppingBag, Instagram, MessageCircle,
  ChevronLeft, ArrowLeft, Sparkles, ShieldCheck, Truck,
  Headphones, Shirt, Watch, Dumbbell, Gem, RefreshCw,
  LogIn, LogOut, LayoutDashboard, Plus, Pencil, Trash2,
  Eye, EyeOff, Package, Layers, Save, Lock, Image as ImageIcon,
  Users, ClipboardList, Truck as TruckIcon, Phone, ExternalLink, Clock, Ruler, AlertTriangle
} from 'lucide-react';
import { supabase } from './supabase.js';
import AdminExtensions from './AdminExtensions.jsx';
import FinanceWorkspace from './FinanceWorkspace.jsx';
import PartnerManager from './PartnerManager.jsx';

const BUCKET = 'vyron-images';
// توحيد خيارات المنتجات القديمة والجديدة سواء كانت نصاً أو مصفوفة.
const normalizeProductOptions = (value) => {
  const source = Array.isArray(value) ? value : value == null ? [] : [value];
  return source.flatMap((entry) => String(entry ?? '').split(/[,،;؛\n\r]+/))
    .map((item) => item.trim()).filter(Boolean)
    .filter((item, index, all) => all.indexOf(item) === index);
};

const ORDER_STATUSES = {
  new: 'جديد',
  contacting: 'جارٍ التواصل',
  confirmed: 'مؤكد',
  rejected: 'مرفوض',
  delivered: 'تم التسليم'
};

const formatPrice = (price) =>
  `${Number(price || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })} ل.س`;

// قوالب المقاسات المعتمدة في المتجر؛ يمكن إضافة مقاسات مخصصة لكل منتج.
const SIZE_PRESETS = {
  clothing: ['S', 'M', 'L', 'XL', 'XXL'],
  shoes: ['40', '41', '42', '43', '44', '45'],
  bags: ['مقاس واحد']
};
const getSizePreset = (categoryName = '') => {
  const name = String(categoryName).toLowerCase();
  if (name.includes('حذاء') || name.includes('أحذية') || name.includes('احذية') || name.includes('صندل')) return SIZE_PRESETS.shoes;
  if (name.includes('حقيبة') || name.includes('حقائب') || name.includes('شنطة') || name.includes('شنط')) return SIZE_PRESETS.bags;
  if (name.includes('ملابس') || name.includes('كنزة') || name.includes('قميص') || name.includes('بنطال') || name.includes('جينز') || name.includes('رياض')) return SIZE_PRESETS.clothing;
  return [];
};

const getErrorMessage = (error) =>
  error?.message || error?.details || 'خطأ غير معروف';

const isDiscountActive = (product) => {
  if (!product.discount_active || product.discount_price == null) return false;
  if (!product.discount_end) return true;
  return new Date(product.discount_end) >= new Date();
};

const getCategoryIcon = (name = '') => {
  const value = name.toLowerCase();
  if (value.includes('عطر')) return Sparkles;
  if (value.includes('رياض')) return Dumbbell;
  if (value.includes('إكسسوار') || value.includes('اكسسوار')) return Watch;
  if (value.includes('ملابس') || value.includes('ألبس')) return Shirt;
  return Gem;
};

const emptyCategory = {
  name: '', parent_id: '', image_url: '', sort_order: 0, visible: true
};

const emptyProduct = {
  category_id: '', name: '', description: '', image_url: '',
  price: '', sale_currency: 'SYP', ask_price: false, sizes: '', colors: '',
  purchase_price: '0', extra_cost: '0',
  discount_active: false, discount_price: '', discount_end: '',
  visible: true
};

const emptyBanner = {
  title: '', description: '', image_url: '', button_text: '',
  target_type: 'none', target_id: '', sort_order: 0, visible: true
};

const emptySupplier = {
  name: '', phone: '', city_country: '', product_types: '',
  notes: ''
};

const emptyPurchase = {
  supplier_id: '', product_id: '', product_name: '', quantity: '1',
  unit_purchase_price: '', extra_cost_total: '0', purchase_currency: 'USD',
  exchange_rate: '', request_key: '',
  purchased_at: new Date().toISOString().slice(0, 10), notes: ''
};

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem('vyron-cart') || '[]'); } catch { return []; } });
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [checkoutSuccess, setCheckoutSuccess] = useState('');
  const [checkoutForm, setCheckoutForm] = useState({ customer_name: '', phone: '', governorate: '', area: '' });
  const [optionProduct, setOptionProduct] = useState(null);
  const [optionSize, setOptionSize] = useState('');
  const [optionColor, setOptionColor] = useState('');

  const [categories, setCategories] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [adminProducts, setAdminProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [storePage, setStorePage] = useState('home');
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [selectedProductDetail, setSelectedProductDetail] = useState(null);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [designRequestOpen, setDesignRequestOpen] = useState(false);
  const [designRequestError, setDesignRequestError] = useState('');
  const [designRequest, setDesignRequest] = useState({ description: '', size: '', contact: '' });
  const [banners, setBanners] = useState([]);
  const [activeBannerIndex, setActiveBannerIndex] = useState(0);
  const [localCampaigns, setLocalCampaigns] = useState([]);
  const [localOutfits, setLocalOutfits] = useState([]);
  const [adminBanners, setAdminBanners] = useState([]);
  const [storeSettings, setStoreSettings] = useState({ whatsapp_number: '', contact_url: '', social_links: {}, exchange_rate: null });
  const [settingsForm, setSettingsForm] = useState({ whatsapp_number: '', contact_url: '', exchange_rate: '' });

  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState('');
  const [productsError, setProductsError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [adminTab, setAdminTab] = useState('products');

  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [bannerFormOpen, setBannerFormOpen] = useState(false);
  const [supplierFormOpen, setSupplierFormOpen] = useState(false);
  const [purchaseFormOpen, setPurchaseFormOpen] = useState(false);

  const [editingCategory, setEditingCategory] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [editingBanner, setEditingBanner] = useState(null);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [editingPurchase, setEditingPurchase] = useState(null);

  const [categoryForm, setCategoryForm] = useState(emptyCategory);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [bannerForm, setBannerForm] = useState(emptyBanner);
  const [supplierForm, setSupplierForm] = useState(emptySupplier);
  const [purchaseForm, setPurchaseForm] = useState(emptyPurchase);

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [adminMessage, setAdminMessage] = useState('');
  const [adminError, setAdminError] = useState('');

  // بيانات الأقسام الجديدة
  const [orders, setOrders] = useState([]);
  const [orderItems, setOrderItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [stockMovements, setStockMovements] = useState([]);
  const [internalSales, setInternalSales] = useState([]);
  const [saleForm, setSaleForm] = useState({ product_id: '', quantity: '1', unit_sale_price: '', notes: '', request_key: crypto.randomUUID() });
  const [stockAdjustForm, setStockAdjustForm] = useState({ product_id: '', quantity_change: '', notes: '' });
  const [staffProfiles, setStaffProfiles] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [supplierSubTab, setSupplierSubTab] = useState('suppliers');
  const [editingPartnerNames, setEditingPartnerNames] = useState({});
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');

  const isOwner = profile?.role === 'owner';
  const isStaff = profile?.active === true &&
    ['owner', 'partner'].includes(profile?.role);

  const clearMessages = () => {
    setAdminError('');
    setAdminMessage('');
  };

  const loadStoreData = async () => {
    setCategoriesLoading(true);
    setProductsLoading(true);
    setCategoriesError('');
    setProductsError('');

    try {
      const [categoryResult, productResult, bannerResult, settingsResult] = await Promise.all([
        supabase.from('categories')
          .select('id,parent_id,name,image_url,sort_order,visible')
          .eq('visible', true)
          .order('sort_order', { ascending: true }),
        supabase.from('products')
          .select(`
            id,category_id,name,description,image_url,
            price,sale_currency,ask_price,sizes,colors,discount_active,
            discount_price,discount_end,views_count,cart_count,
            created_at,visible
          `)
          .eq('visible', true)
          .order('created_at', { ascending: false }),
        supabase.from('banners').select('*')
          .eq('visible', true).order('sort_order', { ascending: true }),
        supabase.from('store_settings').select('whatsapp_number,social_links,exchange_rate').eq('id', 1).maybeSingle()
      ]);

      if (categoryResult.error) {
        setCategoriesError(`خطأ تحميل الأقسام: ${getErrorMessage(categoryResult.error)}`);
        setCategories([]);
      } else {
        const rows = categoryResult.data || [];
        setCategories(rows.filter((item) => !item.parent_id));
      }

      if (productResult.error) {
        setProductsError(`خطأ تحميل المنتجات: ${getErrorMessage(productResult.error)}`);
        setProducts([]);
      } else {
        setProducts(productResult.data || []);
      }

      if (bannerResult.error) {
        console.error('Banners loading error:', bannerResult.error);
        setBanners([]);
      } else {
        setBanners(bannerResult.data || []);
      }

      if (settingsResult.error) {
        console.error('Store settings loading error:', settingsResult.error);
      } else if (settingsResult.data) {
        const nextSettings = {
          whatsapp_number: settingsResult.data.whatsapp_number || '',
          contact_url: settingsResult.data.social_links?.contact_url || '',
          social_links: settingsResult.data.social_links || {},
          exchange_rate: settingsResult.data.exchange_rate ?? null
        };
        setStoreSettings(nextSettings);
        setSettingsForm(nextSettings);
      }
    } catch (error) {
      const message = getErrorMessage(error);
      setCategoriesError(`خطأ الاتصال: ${message}`);
      setProductsError(`خطأ الاتصال: ${message}`);
    } finally {
      setCategoriesLoading(false);
      setProductsLoading(false);
      setRefreshing(false);
    }
  };

  // تحميل كل قسم بشكل مستقل حتى لا يمنع خطأ قسم تحميل بقية الأقسام
  const loadAdminData = async () => {
    if (!isStaff) return;

    const errors = [];

    const [
      categoryResult, productResult, bannerResult,
      orderResult, supplierResult, purchaseResult, profileResult, movementResult, salesResult
    ] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      isOwner
        ? supabase.from('banners').select('*').order('sort_order', { ascending: true })
        : Promise.resolve({ data: [], error: null }),
      supabase.from('orders').select('*').order('created_at', { ascending: false }),
      supabase.from('suppliers').select('*').order('created_at', { ascending: false }),
      supabase.from('supplier_purchases').select('*').order('purchased_at', { ascending: false }),
      isOwner
        ? supabase.from('profiles').select('id,full_name,role,active').order('created_at', { ascending: true })
        : Promise.resolve({ data: [], error: null }),
      supabase.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.from('internal_sales').select('*').order('created_at', { ascending: false }).limit(100)
    ]);

    if (categoryResult.error) errors.push(`الأقسام: ${getErrorMessage(categoryResult.error)}`);
    else setAllCategories(categoryResult.data || []);

    if (productResult.error) errors.push(`المنتجات: ${getErrorMessage(productResult.error)}`);
    else setAdminProducts(productResult.data || []);

    if (bannerResult.error) errors.push(`الإعلانات: ${getErrorMessage(bannerResult.error)}`);
    else setAdminBanners(bannerResult.data || []);

    if (orderResult.error) {
      errors.push(`الطلبات: ${getErrorMessage(orderResult.error)}`);
      setOrders([]);
      setOrderItems([]);
    } else {
      const loadedOrders = orderResult.data || [];
      setOrders(loadedOrders);

      if (loadedOrders.length) {
        const ids = loadedOrders.map((order) => order.id);
        const itemsResult = await supabase.from('order_items')
          .select('*').in('order_id', ids);

        if (itemsResult.error) {
          errors.push(`تفاصيل الطلبات: ${getErrorMessage(itemsResult.error)}`);
          setOrderItems([]);
        } else {
          setOrderItems(itemsResult.data || []);
        }
      } else {
        setOrderItems([]);
      }
    }

    if (supplierResult.error) errors.push(`الموردون: ${getErrorMessage(supplierResult.error)}`);
    else setSuppliers(supplierResult.data || []);

    if (purchaseResult.error) errors.push(`المشتريات: ${getErrorMessage(purchaseResult.error)}`);
    else setPurchases(purchaseResult.data || []);

    if (profileResult.error) errors.push(`حسابات الشركاء: ${getErrorMessage(profileResult.error)}`);
    else if (isOwner) setStaffProfiles(profileResult.data || []);

    if (movementResult.error) errors.push(`حركات المخزون: ${getErrorMessage(movementResult.error)}`);
    else setStockMovements(movementResult.data || []);
    if (salesResult.error) errors.push(`المبيعات الداخلية: ${getErrorMessage(salesResult.error)}`);
    else setInternalSales(salesResult.data || []);

    setAdminError(errors.join(' | '));
  };

  const loadProfile = async (currentSession) => {
    if (!currentSession?.user) {
      setProfile(null);
      return;
    }

    const { data, error } = await supabase.from('profiles')
      .select('id,full_name,role,active')
      .eq('id', currentSession.user.id).maybeSingle();

    if (error) {
      console.error('Profile error:', error);
      setProfile(null);
      return;
    }

    setProfile(data || null);
  };

  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      setSession(data.session);
      await loadProfile(data.session);
      if (mounted) setAuthLoading(false);
    };

    initialize();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
        if (!newSession) {
          setProfile(null);
          setDashboardOpen(false);
        } else {
          setTimeout(() => loadProfile(newSession), 0);
        }
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => { loadStoreData(); }, []);

  useEffect(() => {
    if (isStaff) loadAdminData();
  }, [isStaff]);

  const refreshData = async () => {
    setRefreshing(true);
    await loadStoreData();
    if (isStaff) await loadAdminData();
    setRefreshing(false);
  };

  const imageBanners = banners.filter((banner) => banner.image_url);

  useEffect(() => {
    if (imageBanners.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setActiveBannerIndex((index) => (index + 1) % imageBanners.length);
    }, 30000);
    return () => window.clearInterval(timer);
  }, [imageBanners.length]);

  useEffect(() => {
    if (activeBannerIndex >= imageBanners.length) setActiveBannerIndex(0);
  }, [activeBannerIndex, imageBanners.length]);

  const selectedCategoryIds = useMemo(() => {
    if (!selectedCategory) return [];
    // لا نضم منتجات الفروع إلى القسم الرئيسي؛ كل فرع يعرض منتجاته فقط.
    return [selectedCategory];
  }, [selectedCategory, allCategories]);

  useEffect(() => {
    const loadLocalCampaigns = () => {
      try { const rows = JSON.parse(localStorage.getItem('vyron-ui:campaigns') || '[]'); setLocalCampaigns(Array.isArray(rows) ? rows : []); }
      catch { setLocalCampaigns([]); }
    };
    loadLocalCampaigns();
    window.addEventListener('focus', loadLocalCampaigns);
    window.addEventListener('storage', loadLocalCampaigns);
    return () => { window.removeEventListener('focus', loadLocalCampaigns); window.removeEventListener('storage', loadLocalCampaigns); };
  }, []);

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
        `${product.name || ''} ${product.description || ''}`.toLowerCase().includes(term)
      );
    }

    return result;
  }, [products, selectedCategory, selectedCategoryIds, search]);

  const latestProducts = searchedProducts.slice(0, 8);
  const offerProducts = products.filter(isDiscountActive).slice(0, 8);
  const activeLocalCampaigns = localCampaigns.filter((campaign) => campaign.active && (!campaign.starts || campaign.starts <= new Date().toISOString().slice(0,10)) && (!campaign.ends || campaign.ends >= new Date().toISOString().slice(0,10)));

  const selectedCategoryData = allCategories.find(
    (item) => item.id === selectedCategory
  );

  const selectedSubcategories = allCategories.filter(
    (item) => item.parent_id === selectedCategory && item.visible
  );

  const getProductPrice = (product) => {
    const rawPrice = Number(isDiscountActive(product) ? product.discount_price : product.price);
    if (!Number.isFinite(rawPrice)) return null;
    if (product.sale_currency === 'USD') {
      const rate = Number(storeSettings.exchange_rate);
      if (!Number.isFinite(rate) || rate <= 0) return null;
      return Math.round(rawPrice * rate);
    }
    return rawPrice;
  };
  const getCartItemPrice = (item) => {
    const currentProduct = products.find((product) => product.id === item.product_id)
      || adminProducts.find((product) => product.id === item.product_id);
    return currentProduct ? getProductPrice(currentProduct) : Number(item.unit_price || 0);
  };
  const getProductSizes = (product) => normalizeProductOptions(product.sizes);
  const productCategoryName = allCategories.find((item) => item.id === productForm.category_id)?.name || '';
  const suggestedSizes = getSizePreset(productCategoryName);
  const selectedFormSizes = normalizeProductOptions(productForm.sizes);
  const toggleProductSize = (size) => {
    const next = selectedFormSizes.includes(size) ? selectedFormSizes.filter((item) => item !== size) : [...selectedFormSizes, size];
    setProductForm({ ...productForm, sizes: next.join(', ') });
  };
  const getProductColors = (product) => normalizeProductOptions(product.colors);
  useEffect(() => { try { localStorage.setItem('vyron-cart', JSON.stringify(cart)); } catch { /* storage unavailable */ } }, [cart]);
  const cartTotal = cart.reduce((sum, item) => sum + (Number(getCartItemPrice(item)) || 0) * item.quantity, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const openCategoryPage = (categoryId) => { setSelectedCategory(categoryId); setStorePage('category'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const goHome = () => { setSelectedCategory(null); setStorePage('home'); setSearch(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const openCartPage = () => { setCartOpen(false); setStorePage('cart'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const openProductDetail = (product) => { setSelectedProductDetail(product); setRecentlyViewed((old) => [product, ...old.filter((item) => item.id !== product.id)].slice(0, 8)); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const sendDesignRequest = () => {
    const number = String(storeSettings.whatsapp_number || '').replace(/[^0-9]/g, '');
    if (!number) { setDesignRequestError('رقم واتساب المتجر غير مضبوط حالياً. استخدم رابط التواصل أسفل الصفحة.'); return; }
    const message = `مرحباً VYRON، أريد طلب تصميم أو قطعة غير موجودة في المتجر.\nالتفاصيل: ${designRequest.description || 'سأرسل صورة القطعة عبر واتساب'}\nالمقاس: ${designRequest.size || 'لم أحدد بعد'}\nرقم التواصل: ${designRequest.contact || 'نفس رقم واتساب'}`;
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    setDesignRequestOpen(false);
    setDesignRequestError('');
  };

  const addProductToCart = (product, size = '', color = '') => {
    if (product.ask_price || product.price == null) {
      setCheckoutError('هذا المنتج يحتاج إلى الاستفسار عن السعر ولا يمكن إضافته للطلب الإلكتروني.');
      setStorePage('cart');
      return;
    }
    const currentUnitPrice = getProductPrice(product);
    if (currentUnitPrice == null) {
      setCheckoutError('سعر صرف الدولار غير مضبوط حالياً. لا يمكن إضافة هذا المنتج للسلة.');
      return;
    }
    const key = `${product.id}__${size}__${color}`;
    setCart((old) => {
      const existing = old.find((item) => item.key === key);
      if (existing) return old.map((item) => item.key === key ? { ...item, quantity: item.quantity + 1 } : item);
      return [...old, { key, product_id: product.id, product_name: product.name, image_url: product.image_url || null, unit_price: currentUnitPrice, quantity: 1, size: size || null, color: color || null }];
    });
    setOptionProduct(null);
    setCartOpen(false);
    setStorePage('cart');
    setCheckoutError('');
  };

  const changeCartQuantity = (key, amount) => setCart((old) => old.map((item) => item.key === key ? { ...item, quantity: Math.max(1, item.quantity + amount) } : item));
  const removeCartItem = (key) => setCart((old) => old.filter((item) => item.key !== key));

  const submitPublicOrder = async (event) => {
    event.preventDefault();
    setCheckoutError('');
    setCheckoutSuccess('');
    if (!cart.length) { setCheckoutError('السلة فارغة.'); return; }
    if (cart.some((item) => getCartItemPrice(item) == null)) {
      setCheckoutError('سعر صرف الدولار غير مضبوط. يرجى التواصل مع المتجر قبل إتمام الطلب.');
      return;
    }
    setCheckoutLoading(true);
    try {
      const items = cart.map(({ product_id, quantity, size, color }) => ({ product_id, quantity, size, color }));
      const { data, error } = await supabase.rpc('create_public_order', {
        p_customer_name: checkoutForm.customer_name.trim(),
        p_phone: checkoutForm.phone.trim(),
        p_governorate: checkoutForm.governorate.trim(),
        p_area: checkoutForm.area.trim(),
        p_items: items
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.message || 'تعذر إنشاء الطلب.');
      const orderNumber = data.order_number;
      const lines = cart.map((item) => `- ${item.product_name} × ${item.quantity}${item.size ? ` | المقاس: ${item.size}` : ''}${item.color ? ` | اللون: ${item.color}` : ''} = ${formatPrice(getCartItemPrice(item) * item.quantity)}`).join('\n');
      const message = `طلب جديد من VYRON STORE\nرقم الطلب: ${orderNumber}\nالاسم: ${checkoutForm.customer_name}\nالهاتف: ${checkoutForm.phone}\nالمحافظة: ${checkoutForm.governorate}\nالمنطقة: ${checkoutForm.area}\n\nالمنتجات:\n${lines}\n\nالإجمالي: ${formatPrice(data.total)}`;
      setCheckoutSuccess(`تم حفظ طلبك بنجاح. رقم الطلب: ${orderNumber}`);
      setCart([]);
      setCheckoutOpen(false);
      setCartOpen(false);
      const whatsapp = (storeSettings.whatsapp_number || '').replace(/[^0-9]/g, '');
      if (whatsapp) window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
      else console.info('رقم واتساب المتجر غير مضبوط:', message);
      await loadAdminData();
    } catch (error) {
      setCheckoutError(getErrorMessage(error));
    } finally {
      setCheckoutLoading(false);
    }
  };

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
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

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoginError('');
    setLoginLoading(true);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword
    });

    if (error) {
      setLoginError(getErrorMessage(error));
      setLoginLoading(false);
      return;
    }

    const { data: userProfile, error: profileError } = await supabase
      .from('profiles').select('id,full_name,role,active')
      .eq('id', data.user.id).maybeSingle();

    if (profileError || !userProfile) {
      await supabase.auth.signOut();
      setLoginError('لم يتم العثور على ملف المستخدم في النظام.');
      setLoginLoading(false);
      return;
    }

    if (!userProfile.active || !['owner', 'partner'].includes(userProfile.role)) {
      await supabase.auth.signOut();
      setLoginError('هذا الحساب غير مفعّل أو لا يملك صلاحية دخول الإدارة.');
      setLoginLoading(false);
      return;
    }

    setSession(data.session);
    setProfile(userProfile);
    setLoginOpen(false);
    setDashboardOpen(true);
    setLoginPassword('');
    setLoginLoading(false);
    await loadAdminData();
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setDashboardOpen(false);
    setLoginOpen(false);
  };

  // رفع الصور
  const uploadImage = async (file, folder) => {
    const canUpload = isOwner || (isStaff && folder === 'products');
    if (!canUpload) throw new Error('ليس لديك صلاحية رفع الصور في هذا القسم.');
    if (!file) return null;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('الصيغ المسموحة: JPG وPNG وWebP فقط.');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('حجم الصورة يجب ألا يتجاوز 5 ميغابايت.');
    }

    const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const uniqueId = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const filePath = `${folder}/${Date.now()}-${uniqueId}.${extension}`;

    const { error } = await supabase.storage.from(BUCKET).upload(filePath, file, {
      cacheControl: '3600', upsert: false, contentType: file.type
    });
    if (error) throw error;

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(filePath);
    if (!data?.publicUrl) throw new Error('تعذر الحصول على رابط الصورة.');
    return data.publicUrl;
  };

  const handleImageChange = async (event, setter, field, folder) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!isOwner && !(isStaff && folder === 'products')) {
      setAdminError('ليس لديك صلاحية رفع الصور في هذا القسم.');
      return;
    }

    setUploading(true);
    clearMessages();

    try {
      const url = await uploadImage(file, folder);
      setter((old) => ({ ...old, [field]: url }));
      setAdminMessage('تم رفع الصورة بنجاح. اضغط حفظ لتثبيتها.');
    } catch (error) {
      setAdminError(`تعذر رفع الصورة: ${getErrorMessage(error)}`);
    } finally {
      setUploading(false);
    }
  };

  const imagePicker = (setter, field, folder, currentUrl) => {
    const canUpload = isOwner || (isStaff && folder === 'products');

    return (
      <div className="vyron-image-picker">
        <label>
          <span>اختيار صورة من الجهاز</span>
          <input type="file" accept="image/jpeg,image/png,image/webp"
            disabled={!canUpload || uploading}
            onChange={(event) => handleImageChange(event, setter, field, folder)} />
        </label>
        {currentUrl && (
          <div className="vyron-image-preview">
            <img src={currentUrl} alt="معاينة الصورة" />
            <button type="button" className="vyron-secondary-btn"
              onClick={() => setter((old) => ({ ...old, [field]: '' }))}>
              إزالة الصورة
            </button>
          </div>
        )}
        {!canUpload && <small>ليس لديك صلاحية رفع الصور هنا.</small>}
        {uploading && <small>جارٍ رفع الصورة...</small>}
      </div>
    );
  };

  // الأقسام
  const openNewCategory = () => {
    setEditingCategory(null);
    setCategoryForm({ ...emptyCategory });
    setCategoryFormOpen(true);
    clearMessages();
  };

  const openEditCategory = (category) => {
    setEditingCategory(category);
    setCategoryForm({
      name: category.name || '',
      parent_id: category.parent_id || '',
      image_url: category.image_url || '',
      sort_order: category.sort_order ?? 0,
      visible: category.visible ?? true
    });
    setCategoryFormOpen(true);
    clearMessages();
  };

  const saveCategory = async (event) => {
    event.preventDefault();
    if (!isOwner) return;
    setSaving(true);
    clearMessages();

    const payload = {
      name: categoryForm.name.trim(),
      parent_id: categoryForm.parent_id || null,
      image_url: categoryForm.image_url.trim() || null,
      sort_order: Number(categoryForm.sort_order) || 0,
      visible: Boolean(categoryForm.visible)
    };

    if (!payload.name) {
      setAdminError('اكتب اسم القسم أولاً.');
      setSaving(false);
      return;
    }

    const result = editingCategory
      ? await supabase.from('categories').update(payload).eq('id', editingCategory.id)
      : await supabase.from('categories').insert(payload);

    if (result.error) setAdminError(`تعذر حفظ القسم: ${getErrorMessage(result.error)}`);
    else {
      setAdminMessage('تم حفظ القسم بنجاح.');
      setCategoryFormOpen(false);
      await loadAdminData();
      await loadStoreData();
    }
    setSaving(false);
  };

  const saveStoreSettings = async (event) => {
    event.preventDefault();
    if (!isOwner) return;
    setSaving(true);
    clearMessages();
    const whatsapp = settingsForm.whatsapp_number.trim().replace(/[^0-9]/g, '');
    const contactUrl = settingsForm.contact_url.trim();
    const exchangeRate = settingsForm.exchange_rate === '' ? null : Number(settingsForm.exchange_rate);
    if (exchangeRate !== null && (!Number.isFinite(exchangeRate) || exchangeRate <= 0)) {
      setAdminError('أدخل سعر صرف صحيحاً وأكبر من صفر.');
      setSaving(false);
      return;
    }
    if (contactUrl && !/^https?:\/\//i.test(contactUrl)) {
      setAdminError('رابط التواصل يجب أن يبدأ بـ https:// أو http://');
      setSaving(false);
      return;
    }
    const { error } = await supabase.from('store_settings').update({
      whatsapp_number: whatsapp,
      exchange_rate: exchangeRate,
      social_links: { ...(storeSettings.social_links || {}), contact_url: contactUrl }
    }).eq('id', 1);
    if (error) setAdminError(`تعذر حفظ إعدادات التواصل: ${getErrorMessage(error)}`);
    else {
      const updated = { whatsapp_number: whatsapp, contact_url: contactUrl, exchange_rate: exchangeRate, social_links: { ...(storeSettings.social_links || {}), contact_url: contactUrl } };
      setStoreSettings(updated);
      setSettingsForm(updated);
      setAdminMessage('تم حفظ إعدادات التواصل بنجاح.');
    }
    setSaving(false);
  };

  const deleteCategory = async (category) => {
    if (!isOwner || !window.confirm(`هل تريد حذف القسم "${category.name}"؟`)) return;
    const { error } = await supabase.from('categories').delete().eq('id', category.id);
    if (error) setAdminError(`تعذر حذف القسم: ${getErrorMessage(error)}`);
    else {
      setAdminMessage('تم حذف القسم.');
      await loadAdminData();
      await loadStoreData();
    }
  };

  const toggleCategoryVisibility = async (category) => {
    if (!isOwner) return;
    const { error } = await supabase.from('categories')
      .update({ visible: !category.visible }).eq('id', category.id);
    if (error) setAdminError(getErrorMessage(error));
    else {
      setAdminMessage('تم تحديث ظهور القسم.');
      await loadAdminData();
      await loadStoreData();
    }
  };

  // المنتجات
  const openNewProduct = () => {
    setEditingProduct(null);
    setProductForm({ ...emptyProduct });
    setProductFormOpen(true);
    clearMessages();
  };

  const openEditProduct = (product) => {
    setEditingProduct(product);
    setProductForm({
      category_id: product.category_id || '',
      name: product.name || '',
      description: product.description || '',
      image_url: product.image_url || '',
      price: product.price ?? '',
      sale_currency: product.sale_currency || 'SYP',
      ask_price: product.ask_price ?? false,
      sizes: normalizeProductOptions(product.sizes).join(', '),
      colors: normalizeProductOptions(product.colors).join(', '),
      purchase_price: product.purchase_price ?? 0,
      extra_cost: product.extra_cost ?? 0,
      discount_active: product.discount_active ?? false,
      discount_price: product.discount_price ?? '',
      discount_end: product.discount_end
        ? new Date(product.discount_end).toISOString().slice(0, 16) : '',
      visible: product.visible ?? true
    });
    setProductFormOpen(true);
    clearMessages();
  };

  const saveProduct = async (event) => {
    event.preventDefault();
    if (!isStaff) return;
    setSaving(true);
    clearMessages();

    if (!productForm.name.trim()) {
      setAdminError('اسم المنتج مطلوب.');
      setSaving(false);
      return;
    }

    const parseList = (value) => normalizeProductOptions(value);

    const payload = {
      category_id: productForm.category_id || null,
      name: productForm.name.trim(),
      description: productForm.description.trim(),
      image_url: productForm.image_url.trim() || null,
      price: productForm.ask_price || productForm.price === '' ? null : Number(productForm.price),
      sale_currency: productForm.sale_currency === 'USD' ? 'USD' : 'SYP',
      ask_price: Boolean(productForm.ask_price),
      sizes: parseList(productForm.sizes),
      colors: parseList(productForm.colors),
      discount_active: Boolean(productForm.discount_active),
      discount_price: productForm.discount_active && productForm.discount_price !== ''
        ? Number(productForm.discount_price) : null,
      discount_end: productForm.discount_active && productForm.discount_end
        ? new Date(productForm.discount_end).toISOString() : null,
      visible: Boolean(productForm.visible),
      purchase_price: Number(productForm.purchase_price) || 0,
      extra_cost: Number(productForm.extra_cost) || 0
    };

    if (!productForm.ask_price && payload.price !== null &&
      (!Number.isFinite(payload.price) || payload.price < 0)) {
      setAdminError('أدخل سعر بيع صحيحاً.');
      setSaving(false);
      return;
    }

    if (payload.discount_price !== null &&
      (!Number.isFinite(payload.discount_price) || payload.discount_price < 0)) {
      setAdminError('أدخل سعر خصم صحيحاً.');
      setSaving(false);
      return;
    }

    const result = editingProduct
      ? await supabase.from('products').update(payload).eq('id', editingProduct.id)
      : await supabase.from('products').insert(payload);

    if (result.error) setAdminError(`تعذر حفظ المنتج: ${getErrorMessage(result.error)}`);
    else {
      setAdminMessage('تم حفظ المنتج بنجاح.');
      setProductFormOpen(false);
      await loadAdminData();
      await loadStoreData();
    }
    setSaving(false);
  };

  const deleteProduct = async (product) => {
    if (!isStaff || !window.confirm(`هل تريد حذف المنتج "${product.name}"؟`)) return;
    const { error } = await supabase.from('products').delete().eq('id', product.id);
    if (error) setAdminError(`تعذر حذف المنتج: ${getErrorMessage(error)}`);
    else {
      setAdminMessage('تم حذف المنتج.');
      await loadAdminData();
      await loadStoreData();
    }
  };

  const toggleProductVisibility = async (product) => {
    if (!isStaff) return;
    const { error } = await supabase.from('products')
      .update({ visible: !product.visible }).eq('id', product.id);
    if (error) setAdminError(getErrorMessage(error));
    else {
      setAdminMessage('تم تحديث ظهور المنتج.');
      await loadAdminData();
      await loadStoreData();
    }
  };

  // البنرات
  const openNewBanner = () => {
    setEditingBanner(null);
    setBannerForm({ ...emptyBanner });
    setBannerFormOpen(true);
    clearMessages();
  };

  const openEditBanner = (banner) => {
    setEditingBanner(banner);
    setBannerForm({
      title: banner.title || '',
      description: banner.description || '',
      image_url: banner.image_url || '',
      button_text: banner.button_text || '',
      target_type: banner.target_type || 'none',
      target_id: banner.target_id || '',
      sort_order: banner.sort_order ?? 0,
      visible: banner.visible ?? true
    });
    setBannerFormOpen(true);
    clearMessages();
  };

  const saveBanner = async (event) => {
    event.preventDefault();
    if (!isOwner) return;
    setSaving(true);
    clearMessages();

    const payload = {
      title: bannerForm.title.trim(),
      description: bannerForm.description.trim(),
      image_url: bannerForm.image_url.trim() || null,
      button_text: bannerForm.button_text.trim(),
      target_type: bannerForm.target_type,
      target_id: bannerForm.target_type === 'none' ? null : bannerForm.target_id || null,
      sort_order: Number(bannerForm.sort_order) || 0,
      visible: Boolean(bannerForm.visible)
    };

    if (!payload.title) {
      setAdminError('عنوان الإعلان مطلوب.');
      setSaving(false);
      return;
    }
    if (payload.target_type !== 'none' && !payload.target_id) {
      setAdminError('اختر وجهة الإعلان.');
      setSaving(false);
      return;
    }

    const result = editingBanner
      ? await supabase.from('banners').update(payload).eq('id', editingBanner.id)
      : await supabase.from('banners').insert(payload);

    if (result.error) setAdminError(`تعذر حفظ الإعلان: ${getErrorMessage(result.error)}`);
    else {
      setAdminMessage('تم حفظ الإعلان بنجاح.');
      setBannerFormOpen(false);
      await loadAdminData();
      await loadStoreData();
    }
    setSaving(false);
  };

  const deleteBanner = async (banner) => {
    if (!isOwner || !window.confirm(`هل تريد حذف الإعلان "${banner.title}"؟`)) return;
    const { error } = await supabase.from('banners').delete().eq('id', banner.id);
    if (error) setAdminError(`تعذر حذف الإعلان: ${getErrorMessage(error)}`);
    else {
      setAdminMessage('تم حذف الإعلان.');
      await loadAdminData();
      await loadStoreData();
    }
  };

  const toggleBannerVisibility = async (banner) => {
    if (!isOwner) return;
    const { error } = await supabase.from('banners')
      .update({ visible: !banner.visible }).eq('id', banner.id);
    if (error) setAdminError(getErrorMessage(error));
    else {
      setAdminMessage('تم تحديث ظهور الإعلان.');
      await loadAdminData();
      await loadStoreData();
    }
  };

  const openBannerTarget = (banner) => {
    if (banner.target_type === 'category' && banner.target_id) {
      setSelectedCategory(banner.target_id);
      scrollTo('new-arrivals');
    } else if (banner.target_type === 'product' && banner.target_id) {
      const target = products.find((item) => item.id === banner.target_id);
      if (target) {
        setSearch(target.name);
        setSelectedCategory(null);
        scrollTo('new-arrivals');
      }
    }
  };

  // الطلبات: تغيير الحالة عبر الدالة الموجودة في قاعدة البيانات
  const updateOrderStatus = async (order, nextStatus) => {
    if (!isStaff) return;
    clearMessages();
    setSaving(true);

    const { error } = await supabase.rpc('update_order_status', {
      p_order_id: order.id,
      p_new_status: nextStatus
    });

    if (error) {
      setAdminError(`تعذر تحديث حالة الطلب: ${getErrorMessage(error)}`);
    } else {
      setAdminMessage('تم تحديث حالة الطلب.');
      await loadAdminData();
      if (selectedOrder?.id === order.id) {
        setSelectedOrder({ ...order, status: nextStatus });
      }
    }
    setSaving(false);
  };

  const getOrderItems = (orderId) =>
    orderItems.filter((item) => item.order_id === orderId);

  const getWhatsAppLink = (phone) =>
    `https://wa.me/${String(phone || '').replace(/\D/g, '')}`;

  const filteredOrders = orders.filter((order) =>
    orderStatusFilter === 'all' || order.status === orderStatusFilter
  );

  // الموردون
  const openNewSupplier = () => {
    setEditingSupplier(null);
    setSupplierForm({ ...emptySupplier });
    setSupplierFormOpen(true);
    clearMessages();
  };

  const openEditSupplier = (supplier) => {
    setEditingSupplier(supplier);
    setSupplierForm({
      name: supplier.name || '',
      phone: supplier.phone || '',
      city_country: supplier.city_country || '',
      product_types: (supplier.product_types || []).join(', '),
      notes: supplier.notes || ''
    });
    setSupplierFormOpen(true);
    clearMessages();
  };

  const saveSupplier = async (event) => {
    event.preventDefault();
    if (!isStaff) return;
    setSaving(true);
    clearMessages();

    if (!supplierForm.name.trim() || !supplierForm.phone.trim()) {
      setAdminError('اسم المورد ورقم الهاتف مطلوبان.');
      setSaving(false);
      return;
    }

    const payload = {
      name: supplierForm.name.trim(),
      phone: supplierForm.phone.trim(),
      city_country: supplierForm.city_country.trim(),
      product_types: supplierForm.product_types.split(',')
        .map((item) => item.trim()).filter(Boolean),
      notes: supplierForm.notes.trim(),
      updated_at: new Date().toISOString()
    };

    let result;
    if (editingSupplier) {
      result = await supabase.from('suppliers')
        .update(payload).eq('id', editingSupplier.id);
    } else {
      result = await supabase.from('suppliers').insert({
        ...payload,
        created_by: session?.user?.id
      });
    }

    if (result.error) setAdminError(`تعذر حفظ المورد: ${getErrorMessage(result.error)}`);
    else {
      setAdminMessage('تم حفظ بيانات المورد.');
      setSupplierFormOpen(false);
      await loadAdminData();
    }
    setSaving(false);
  };

  const deleteSupplier = async (supplier) => {
    if (!isStaff || !window.confirm(`هل تريد حذف المورد "${supplier.name}"؟`)) return;
    const { error } = await supabase.from('suppliers').delete().eq('id', supplier.id);
    if (error) {
      const message = `${error.message || ''} ${error.details || ''}`.toLowerCase();
      if (error.code === '23503' || message.includes('foreign key') || message.includes('supplier_purchases')) {
        setAdminError('لا يمكن حذف هذا المورد لأنه مرتبط بسجلات مشتريات. يمكنك تعديل بياناته أو الاحتفاظ به دون حذف.');
      } else {
        setAdminError(`تعذر حذف المورد: ${getErrorMessage(error)}`);
      }
    } else {
      setAdminMessage('تم حذف المورد.');
      await loadAdminData();
    }
  };

  // مشتريات الموردين: كل عملية شراء جديدة مرتبطة بمنتج وتزيد المخزون عبر trigger قاعدة البيانات.
  const openNewPurchase = (supplier = null) => {
    setEditingPurchase(null);
    setPurchaseForm({
      ...emptyPurchase,
      supplier_id: supplier?.id || '',
      purchase_currency: 'USD',
      exchange_rate: Number(storeSettings.exchange_rate) > 0 ? String(storeSettings.exchange_rate) : '',
      request_key: crypto.randomUUID(),
      purchased_at: new Date().toISOString().slice(0, 10)
    });
    setPurchaseFormOpen(true);
    clearMessages();
  };

  const openEditPurchase = (purchase) => {
    if (purchase.product_id) {
      setAdminError('هذه العملية مرتبطة بالمخزون ولا يمكن تعديلها؛ سجّل حركة تصحيحية بدلاً منها.');
      return;
    }
    setEditingPurchase(purchase);
    setPurchaseForm({
      supplier_id: purchase.supplier_id || '', product_id: '',
      product_name: purchase.product_name || '', quantity: String(purchase.quantity ?? 1),
      unit_purchase_price: String(purchase.unit_purchase_price ?? ''),
      extra_cost_total: String(purchase.extra_cost_total ?? 0),
      purchase_currency: purchase.purchase_currency || 'USD',
      exchange_rate: purchase.exchange_rate_at_purchase == null ? '' : String(purchase.exchange_rate_at_purchase),
      request_key: '',
      purchased_at: purchase.purchased_at || new Date().toISOString().slice(0, 10),
      notes: purchase.notes || ''
    });
    setPurchaseFormOpen(true);
    clearMessages();
  };

  const savePurchase = async (event) => {
    event.preventDefault();
    if (!isStaff) return;
    setSaving(true);
    clearMessages();

    const quantity = Number(purchaseForm.quantity);
    const unitPrice = Number(purchaseForm.unit_purchase_price);
    const extraCost = Number(purchaseForm.extra_cost_total || 0);
    const selectedProduct = adminProducts.find((item) => item.id === purchaseForm.product_id);
    const productName = selectedProduct?.name || purchaseForm.product_name.trim();

    if (!purchaseForm.supplier_id || !productName || (!editingPurchase && !purchaseForm.product_id)) {
      setAdminError('اختر المورد والمنتج من قائمة منتجات المتجر.');
      setSaving(false);
      return;
    }
    if (!Number.isInteger(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0 || !Number.isFinite(extraCost) || extraCost < 0) {
      setAdminError('تحقق من الكمية وسعر الشراء والتكاليف الإضافية.');
      setSaving(false);
      return;
    }

    const currency = purchaseForm.purchase_currency;
    const exchangeRate = purchaseForm.exchange_rate === ''
      ? Number(storeSettings.exchange_rate)
      : Number(purchaseForm.exchange_rate);

    if (!editingPurchase && !['USD', 'SYP'].includes(currency)) {
      setAdminError('اختر عملة شراء صحيحة.');
      setSaving(false);
      return;
    }
    if (!editingPurchase && currency === 'USD' && (!Number.isFinite(exchangeRate) || exchangeRate <= 0)) {
      setAdminError('أدخل سعر صرف صحيحاً للدولار أو حدّث سعر الصرف من إعدادات المتجر.');
      setSaving(false);
      return;
    }

    const payload = {
      supplier_id: purchaseForm.supplier_id,
      product_id: purchaseForm.product_id || null,
      product_name: productName,
      quantity,
      unit_purchase_price: unitPrice,
      extra_cost_total: extraCost,
      purchased_at: purchaseForm.purchased_at,
      notes: purchaseForm.notes.trim()
    };

    const result = editingPurchase
      ? await supabase.from('supplier_purchases').update(payload).eq('id', editingPurchase.id)
      : await supabase.rpc('create_supplier_purchase', {
          p_request_key: purchaseForm.request_key || crypto.randomUUID(),
          p_supplier_id: purchaseForm.supplier_id,
          p_product_name: productName,
          p_quantity: quantity,
          p_unit_purchase_price: unitPrice,
          p_purchase_currency: currency,
          p_exchange_rate: currency === 'USD' ? exchangeRate : null,
          p_extra_cost_total: extraCost,
          p_purchased_at: purchaseForm.purchased_at,
          p_notes: purchaseForm.notes.trim(),
          p_product_id: purchaseForm.product_id || null
        });

    if (result.error) setAdminError(`تعذر حفظ المشتريات: ${getErrorMessage(result.error)}`);
    else {
      setAdminMessage(editingPurchase ? 'تم تحديث سجل الشراء القديم.' : 'تم تسجيل الشراء وإضافة الكمية والحركة المالية عبر قاعدة البيانات.');
      setPurchaseFormOpen(false);
      await loadAdminData();
    }
    setSaving(false);
  };

  const deletePurchase = async (purchase) => {
    if (!isStaff || purchase.product_id) {
      setAdminError('لا يمكن حذف عملية شراء مرتبطة بالمخزون؛ استخدم حركة تصحيحية.');
      return;
    }
    if (!window.confirm('هل تريد حذف سجل عملية الشراء القديمة؟')) return;
    const { error } = await supabase.from('supplier_purchases').delete().eq('id', purchase.id);
    if (error) setAdminError(`تعذر حذف عملية الشراء: ${getErrorMessage(error)}`);
    else {
      setAdminMessage('تم حذف سجل المشتريات القديم.');
      await loadAdminData();
    }
  };

  const createInternalSale = async (event) => {
    event.preventDefault();
    if (!isStaff) return;
    clearMessages();
    const qty = Number(saleForm.quantity);
    const price = Number(saleForm.unit_sale_price);
    if (!saleForm.product_id || !Number.isInteger(qty) || qty < 1 || !Number.isFinite(price) || price < 0) {
      setAdminError('اختر المنتج وتأكد من الكمية وسعر البيع.');
      return;
    }
    setSaving(true);
    const { data, error } = await supabase.rpc('create_internal_sale', {
      p_items: [{ product_id: saleForm.product_id, quantity: qty, unit_sale_price: price }],
      p_notes: saleForm.notes.trim() || null,
      p_request_key: saleForm.request_key
    });
    if (error) setAdminError(`تعذر تسجيل البيع: ${getErrorMessage(error)}`);
    else {
      setAdminMessage(`تم تسجيل البيع. الإجمالي ${formatPrice(data?.total)} — الربح ${formatPrice(data?.profit)}.`);
      setSaleForm({ product_id: '', quantity: '1', unit_sale_price: '', notes: '', request_key: crypto.randomUUID() });
      await loadAdminData();
      await loadStoreData();
    }
    setSaving(false);
  };

  const adjustStock = async (event) => {
    event.preventDefault();
    if (!isStaff) return;
    const qty = Number(stockAdjustForm.quantity_change);
    if (!stockAdjustForm.product_id || !Number.isInteger(qty) || qty === 0 || !stockAdjustForm.notes.trim()) {
      setAdminError('اختر المنتج وأدخل كمية موجبة للزيادة أو سالبة للنقصان مع سبب الحركة.');
      return;
    }
    setSaving(true);
    const { error } = await supabase.rpc('adjust_product_stock', {
      p_product_id: stockAdjustForm.product_id,
      p_quantity_change: qty,
      p_notes: stockAdjustForm.notes.trim()
    });
    if (error) setAdminError(`تعذر تعديل المخزون: ${getErrorMessage(error)}`);
    else {
      setAdminMessage('تم تحديث المخزون وتسجيل حركة التعديل.');
      setStockAdjustForm({ product_id: '', quantity_change: '', notes: '' });
      await loadAdminData();
      await loadStoreData();
    }
    setSaving(false);
  };

  // إدارة حسابات الشركاء: المدير فقط، ولا تعديل للدور
  const savePartnerName = async (partner) => {
    if (!isOwner || partner.role !== 'partner') return;
    const fullName = (editingPartnerNames[partner.id] ?? partner.full_name ?? '').trim();

    if (!fullName) {
      setAdminError('اسم الشريك لا يمكن أن يكون فارغاً.');
      return;
    }

    setSaving(true);
    clearMessages();

    const { error } = await supabase.from('profiles')
      .update({ full_name: fullName })
      .eq('id', partner.id)
      .eq('role', 'partner');

    if (error) setAdminError(`تعذر تعديل الاسم: ${getErrorMessage(error)}`);
    else {
      setAdminMessage('تم تحديث اسم الشريك.');
      await loadAdminData();
    }
    setSaving(false);
  };

  const togglePartnerActive = async (partner) => {
    if (!isOwner || partner.role !== 'partner') return;
    const nextActive = !partner.active;
    if (!window.confirm(
      `هل تريد ${nextActive ? 'تفعيل' : 'تعطيل'} حساب ${partner.full_name || 'الشريك'}؟`
    )) return;

    setSaving(true);
    clearMessages();

    try {
      const { error } = await supabase.functions.invoke('manage-partner-status', {
        body: { partner_id: partner.id, active: nextActive },
      });

      if (error) {
        setAdminError(`تعذر تغيير حالة الحساب: ${getErrorMessage(error)}`);
        return;
      }

      setAdminMessage(`تم ${nextActive ? 'تفعيل' : 'تعطيل'} حساب الشريك وتسجيل العملية.`);
      await loadAdminData();
    } catch (error) {
      setAdminError(`تعذر تغيير حالة الحساب: ${getErrorMessage(error)}`);
    } finally {
      setSaving(false);
    }
  };

  const renderProduct = (product) => {
    const discounted = isDiscountActive(product);
    const currentPrice = discounted ? product.discount_price : product.price;

    return (
      <article className="vyron-product-card" key={product.id}>
        <div className="vyron-product-image" role="button" tabIndex={0} onClick={() => openProductDetail(product)} onKeyDown={(event) => { if (event.key === 'Enter') openProductDetail(product); }}>
          {product.image_url
            ? <img src={product.image_url} alt={product.name} loading="lazy" />
            : <div className="vyron-no-image"><ShoppingBag size={34} /><span>VYRON</span></div>}
          {discounted && <span className="vyron-discount-badge">عرض خاص</span>}
        </div>
        <div className="vyron-product-info">
          <h3><button type="button" className="vyron-product-title-button" onClick={() => openProductDetail(product)}>{product.name}</button></h3>
          <p className="vyron-product-description">{product.description || ''}</p>
          <div className="vyron-product-price">
            {product.ask_price
              ? <span className="vyron-ask-price">استفسر عن السعر</span>
              : <>
                {discounted && <span className="vyron-old-price">{product.sale_currency === 'USD' && !(Number(storeSettings.exchange_rate) > 0) ? '—' : formatPrice(product.sale_currency === 'USD' ? Math.round(Number(product.price) * Number(storeSettings.exchange_rate)) : product.price)}</span>}
                <strong>{getProductPrice(product) == null ? 'سعر الصرف غير مضبوط' : formatPrice(getProductPrice(product))}</strong>
              </>}
          </div>
          {getProductSizes(product).length > 0 &&
            <div className="vyron-product-options"><span>المقاسات:</span>{getProductSizes(product).slice(0, 5).join(' - ')}</div>}
          {getProductColors(product).length > 0 &&
            <div className="vyron-product-options"><span>الألوان:</span>{getProductColors(product).slice(0, 4).join(' - ')}</div>}
          <button type="button" className="vyron-detail-link" onClick={() => openProductDetail(product)}>عرض التفاصيل</button>
          <button type="button" className="vyron-add-cart" onClick={() => {
            if (getProductSizes(product).length || getProductColors(product).length) {
              setOptionProduct(product); setOptionSize(''); setOptionColor('');
            } else addProductToCart(product);
          }} disabled={product.ask_price || product.price == null}>
            <ShoppingBag size={16} /> إضافة إلى السلة
          </button>
        </div>
      </article>
    );
  };

  const adminCategories = allCategories;

  return (
    <div className="app" dir="rtl">
      <style>{`
        .vyron-campaign-strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;padding:18px 6%;background:#111;border-block:1px solid rgba(198,166,106,.25)}.vyron-campaign-strip article{padding:12px 16px;border:1px solid rgba(198,166,106,.35);border-radius:10px}.vyron-campaign-strip span{display:block;color:var(--gold);font-size:11px;font-weight:800}.vyron-campaign-strip strong{display:block;margin:3px 0}.vyron-campaign-strip p{color:#aaa;font-size:12px}.vyron-add-cart{width:100%;margin-top:13px;padding:11px;background:var(--gold);color:#111;border:0;display:flex;align-items:center;justify-content:center;gap:8px;font-weight:800;cursor:pointer}.vyron-add-cart:disabled{opacity:.45;cursor:not-allowed}
        .vyron-cart-list{display:grid;gap:12px;margin:18px 0}.vyron-cart-page{min-height:55vh}.vyron-cart-page-actions{display:flex;gap:10px;flex-wrap:wrap}.vyron-cart-page-actions button{min-width:180px}.vyron-cart-page .vyron-cart-row{border-radius:12px}.vyron-cart-page .vyron-cart-total{max-width:620px;margin-inline-start:auto}.vyron-cart-row{display:flex;align-items:center;gap:12px;padding:12px;background:#171717;border:1px solid #333}.vyron-cart-row img{width:58px;height:58px;object-fit:cover}.vyron-cart-details{flex:1;min-width:0}.vyron-cart-details strong,.vyron-cart-details small{display:block}.vyron-cart-controls{display:flex;align-items:center;gap:8px}.vyron-cart-controls button{background:#292929;color:#fff;border:1px solid #555;padding:5px 10px;cursor:pointer}.vyron-checkout-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.vyron-checkout-grid label{display:grid;gap:6px}.vyron-checkout-grid input{width:100%;padding:12px;background:#111;color:#fff;border:1px solid #444}.vyron-cart-total{display:flex;justify-content:space-between;padding:14px 0;border-top:1px solid #555;font-weight:800}.vyron-cart-error{padding:10px;background:#4b2020;color:#ffdede;margin:10px 0}.vyron-cart-success{padding:12px;background:#173b27;color:#d5ffe2;margin:10px 0}@media(max-width:600px){.vyron-checkout-grid{grid-template-columns:1fr}.vyron-cart-row{flex-wrap:wrap}}
        .vyron-status{padding:25px 15px;text-align:center;color:#aaa;font-size:13px;background:#101010;border:1px solid rgba(255,255,255,.08);margin-top:15px;overflow-wrap:anywhere;line-height:1.9}
        .vyron-status button,.vyron-admin-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;margin-top:12px;padding:10px 15px;color:#111;background:var(--gold);border:0;font-weight:800;cursor:pointer}
        .vyron-subcategories{display:flex;flex-wrap:wrap;gap:10px;margin:-15px 0 25px}
        .vyron-subcategory{border:1px solid rgba(198,166,106,.4);color:#c6a66a;background:#151515;padding:9px 15px;font-size:12px;cursor:pointer}
        .vyron-subcategory.active,.vyron-subcategory:hover{color:#111;background:#c6a66a}
        .vyron-clear-category{border:1px solid #555;color:#ddd;background:transparent;padding:9px 15px;font-size:12px;cursor:pointer}
        .vyron-category-card{cursor:pointer;text-align:right;color:inherit;font:inherit}
        .vyron-category-card.selected{border-color:var(--gold)}
        .vyron-category-image{width:100%;height:95px;object-fit:contain;margin:12px 0}
        .vyron-products-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:17px;margin-top:25px}
        .vyron-product-card{min-width:0;overflow:hidden;background:linear-gradient(145deg,#1b1b1b,#101010);border:1px solid rgba(255,255,255,.09);transition:.25s}
        .vyron-product-card:hover{border-color:var(--gold);transform:translateY(-4px)}
        .vyron-product-image{position:relative;height:230px;background:#181818;overflow:hidden}
        .vyron-product-image img{width:100%;height:100%;object-fit:cover;display:block}
        .vyron-no-image{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:var(--gold);opacity:.65}
        .vyron-no-image span{font-family:Arial,sans-serif;letter-spacing:4px;font-size:11px}
        .vyron-discount-badge{position:absolute;top:12px;right:12px;padding:5px 9px;color:#111;background:var(--gold);font-size:10px;font-weight:800}
        .vyron-product-info{padding:15px}
        .vyron-product-info h3{color:#eee;font-size:14px;margin-bottom:7px}
        .vyron-product-description{color:#999;font-size:11px;line-height:1.8;min-height:38px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
        .vyron-product-price{display:flex;align-items:center;flex-wrap:wrap;gap:9px;margin-top:13px}
        .vyron-product-price strong,.vyron-ask-price{color:var(--gold);font-size:14px;font-weight:800}
        .vyron-old-price{color:#777;text-decoration:line-through;font-size:11px}
        .vyron-product-options{margin-top:9px;color:#aaa;font-size:10px;line-height:1.7}
        .vyron-product-options span{color:var(--gold);margin-left:5px}
        .vyron-section-action{border:1px solid #555;color:var(--gold);background:transparent;padding:8px 13px;cursor:pointer;font-size:11px}
        .vyron-admin-entry{display:flex;align-items:center;gap:7px;border:1px solid rgba(198,166,106,.5);background:transparent;color:var(--gold);padding:9px 12px;cursor:pointer;font-size:12px}
        .vyron-modal-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.82);z-index:9998;display:flex;align-items:center;justify-content:center;padding:15px;overflow:auto}
        .vyron-modal{width:min(560px,100%);max-height:92vh;overflow:auto;background:#151515;border:1px solid rgba(198,166,106,.45);padding:24px;color:#eee}
        .vyron-modal h2{color:var(--gold);margin:0 0 18px;font-size:21px}
        .vyron-form{display:grid;gap:13px}
        .vyron-form label{display:grid;gap:6px;color:#ccc;font-size:12px}
        .vyron-form input,.vyron-form textarea,.vyron-form select{width:100%;padding:11px;background:#0d0d0d;border:1px solid #444;color:#fff;outline:none;border-radius:0;font:inherit}
        .vyron-form input:focus,.vyron-form textarea:focus,.vyron-form select:focus{border-color:var(--gold)}
        .vyron-form textarea{min-height:75px;resize:vertical}
        .vyron-check{display:flex!important;align-items:center;gap:9px!important}
        .vyron-check input{width:auto}
        .vyron-form-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:5px}
        .vyron-secondary-btn{padding:10px 15px;border:1px solid #555;color:#ddd;background:transparent;cursor:pointer}
        .vyron-error{padding:10px;background:#351919;color:#ffb7b7;font-size:12px;line-height:1.7}
        .vyron-success{padding:10px;background:#17301e;color:#b7f2c2;font-size:12px}
        .vyron-dashboard{position:fixed;inset:0;z-index:9997;background:#0c0c0c;color:#eee;overflow:auto;padding:18px}
        .vyron-dashboard-inner{max-width:1200px;margin:auto}
        .vyron-dashboard-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;border-bottom:1px solid #333;padding-bottom:16px;margin-bottom:18px}
        .vyron-dashboard-head h2{color:var(--gold);margin:0;font-size:22px}
        .vyron-dashboard-head p{color:#999;font-size:12px;margin:6px 0 0}
        .vyron-dashboard-actions{display:flex;gap:8px;flex-wrap:wrap}
        .vyron-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px}
        .vyron-tab{display:inline-flex;align-items:center;gap:7px;padding:10px 17px;background:#171717;color:#bbb;border:1px solid #333;cursor:pointer}
        .vyron-tab.active{background:var(--gold);color:#111;border-color:var(--gold);font-weight:800}
        .vyron-admin-toolbar{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:15px}
        .vyron-admin-toolbar h3{margin:0;color:#eee}
        .vyron-admin-table-wrap{overflow:auto;border:1px solid #292929}
        .vyron-admin-table{width:100%;border-collapse:collapse;min-width:650px}
        .vyron-admin-table th,.vyron-admin-table td{padding:12px;text-align:right;border-bottom:1px solid #292929;font-size:12px;vertical-align:middle}
        .vyron-admin-table th{color:var(--gold);background:#171717}
        .vyron-admin-table td{color:#ddd}
        .vyron-admin-table tr:hover td{background:#151515}
        .vyron-row-actions{display:flex;gap:6px;flex-wrap:wrap}
        .vyron-small-action{display:inline-flex;align-items:center;gap:5px;padding:7px 9px;background:#202020;border:1px solid #444;color:#ddd;cursor:pointer;font-size:11px}
        .vyron-small-action.gold{color:var(--gold);border-color:#705c35}
        .vyron-small-action.danger{color:#ff9999;border-color:#633}
        .vyron-pill{display:inline-block;padding:4px 8px;font-size:10px;background:#263326;color:#a9e6ae}
        .vyron-pill.off{background:#3a2525;color:#ffb5b5}
        .vyron-empty-admin{padding:30px;text-align:center;color:#999;background:#151515}
        .vyron-image-picker{display:grid;gap:10px;padding:12px;background:#101010;border:1px solid #333}
        .vyron-image-picker label{display:grid;gap:7px;color:var(--gold);font-size:12px}
        .vyron-image-picker input{font-size:11px}
        .vyron-image-preview{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
        .vyron-image-preview img{width:110px;height:90px;object-fit:cover;border:1px solid #555}
        .vyron-image-picker small{color:#aaa}
        .vyron-banner-strip{background:#17130d;color:#d6bd8e;text-align:center;padding:10px 12px;font-size:12px;border-bottom:1px solid rgba(198,166,106,.25)}
        .vyron-banner-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:20px}
        .vyron-banner-card{position:relative;min-height:190px;overflow:hidden;background:#151515;border:1px solid rgba(198,166,106,.25);cursor:pointer}
        .vyron-banner-card img{width:100%;height:100%;min-height:190px;object-fit:cover;display:block;opacity:.65}
        .vyron-banner-overlay{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:22px;background:linear-gradient(90deg,rgba(0,0,0,.8),rgba(0,0,0,.08));color:white}
        .vyron-banner-overlay h3{color:var(--gold);font-size:20px;margin:0 0 8px}
        .vyron-banner-overlay p{font-size:12px;line-height:1.8;margin:0 0 12px;max-width:80%}
        .vyron-banner-overlay span{border:1px solid var(--gold);padding:7px 12px;color:var(--gold);font-size:11px}
        .vyron-order-detail{margin-top:15px;padding:16px;background:#151515;border:1px solid #333}
        .vyron-order-detail h4{color:var(--gold);margin:0 0 12px}
        .vyron-order-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:15px}
        .vyron-info-box{background:#101010;padding:12px;border:1px solid #292929;min-width:0}
        .vyron-info-box small{display:block;color:#999;margin-bottom:5px}
        .vyron-info-box strong{color:#eee;font-size:13px;overflow-wrap:anywhere}
        .vyron-order-item{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid #292929;font-size:12px}
        .vyron-order-links{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
        .vyron-order-links a{display:inline-flex;align-items:center;gap:6px;padding:9px 12px;background:#202020;border:1px solid #444;color:var(--gold);text-decoration:none;font-size:12px}
        .vyron-filter{padding:9px;background:#101010;color:#eee;border:1px solid #444}
        .vyron-partner-input{min-width:130px;padding:8px;background:#101010;border:1px solid #444;color:#fff}
        .vyron-subtabs{display:flex;gap:8px;margin:0 0 15px;flex-wrap:wrap}
        .vyron-subtab{padding:9px 14px;background:#171717;color:#bbb;border:1px solid #444;cursor:pointer}
        .vyron-subtab.active{background:#c6a66a;color:#111}
        .vyron-login-trigger{display:flex;align-items:center;gap:7px}
        @media(max-width:1000px){.vyron-products-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media(max-width:700px){
          .vyron-product-image{height:175px}.vyron-product-info{padding:11px}
          .vyron-product-info h3{font-size:12px}.vyron-products-grid{gap:10px}
          .vyron-dashboard{padding:12px}.vyron-modal{padding:17px}
          .vyron-banner-grid{grid-template-columns:1fr}
          .vyron-order-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
        }
        @media(max-width:420px){.vyron-order-grid{grid-template-columns:1fr}}
      `}</style>

      {banners.some((item) => item.title || item.description) && (
        <div className="vyron-banner-strip">
          {banners.filter((item) => item.title || item.description).map((banner) => (
            <span key={banner.id} style={{ margin: '0 18px' }}>
              {banner.title}{banner.description ? ` — ${banner.description}` : ''}
            </span>
          ))}
        </div>
      )}

      <div className="top-strip">
        <span>VYRON STORE</span>
        <span className="top-message">اكتشف أناقتك بأسلوب مختلف</span>
        <span className="top-en">STYLE BEGINS HERE</span>
      </div>

      <header className="header">
        <div className="header-right">
          <button className="icon-button mobile-menu-button"
            onClick={() => setMenuOpen(!menuOpen)} aria-label="القائمة">
            {menuOpen ? <X /> : <Menu />}
          </button>
          <a href="#home" onClick={(event) => { event.preventDefault(); goHome(); }} className="brand">
            <span className="brand-name">VYRON</span>
            <span className="brand-sub">STORE</span>
          </a>
        </div>

        <nav className={`main-nav ${menuOpen ? 'nav-open' : ''}`}>
          <a href="#home" onClick={(event) => { event.preventDefault(); setMenuOpen(false); goHome(); }}>الرئيسية</a>
          <a href="#categories" onClick={() => setMenuOpen(false)}>الأقسام</a>
          <a href="#new-arrivals" onClick={() => setMenuOpen(false)}>أحدث المنتجات</a>
          <a href="#offers" onClick={() => setMenuOpen(false)}>العروض</a>
          <a href="#footer" onClick={() => setMenuOpen(false)}>تواصل معنا</a>
        </nav>

        <div className="header-left">
          <button className="icon-button" aria-label="البحث"
            onClick={() => setSearchOpen(!searchOpen)}><Search /></button>
          <button className="cart-button" onClick={openCartPage} aria-label="السلة">
            <ShoppingBag /><span>السلة ({cartCount})</span>
          </button>
          {!authLoading && (
            isStaff
              ? <button className="vyron-admin-entry" onClick={() => setDashboardOpen(true)}>
                <LayoutDashboard size={16} /><span>الإدارة</span>
              </button>
              : <button className="vyron-admin-entry" onClick={() => setLoginOpen(true)}>
                <LogIn size={16} /><span>دخول الإدارة</span>
              </button>
          )}
        </div>
      </header>

      {searchOpen && (
        <div className="search-panel">
          <div className="search-box">
            <Search size={19} />
            <input autoFocus value={search}
              onChange={(e) => { setSearch(e.target.value); setSelectedCategory(null); }}
              onKeyDown={(e) => { if (e.key === 'Enter') scrollTo('new-arrivals'); }}
              placeholder="ابحث عن اسم المنتج..." />
            <button onClick={() => { setSearch(''); setSearchOpen(false); }} aria-label="إغلاق البحث">
              <X size={19} />
            </button>
          </div>
          <p>اكتب اسم المنتج للبحث ضمن المنتجات المتاحة.</p>
        </div>
      )}

      <main>
        <section className="hero" id="home" style={{ display: storePage === 'home' ? undefined : 'none' }}>
          <div className="hero-decoration hero-decoration-one"></div>
          <div className="hero-decoration hero-decoration-two"></div>
          <div className="hero-content">
            <div className="hero-label"><span></span>VYRON MEN'S COLLECTION<span></span></div>
            <h1>أناقتك ليست<br /><span>مجرد مظهر</span><br />بل هويتك.</h1>
            <p className="hero-description">
              اكتشف عالماً من الأناقة الرجالية والتجهيزات المختارة بعناية لتعبّر عن شخصيتك.
            </p>
            <button className="primary-button" onClick={() => scrollTo('categories')}>
              اكتشف الأقسام <ArrowLeft size={18} />
            </button>
            <div className="hero-bottom-label">
              <span>01</span><span className="hero-line"></span><span>STYLE YOUR IDENTITY</span>
            </div>
          </div>
          <div className="hero-side-text">VYRON / 2026</div>
        </section>

        {banners.filter((banner) => banner.image_url).length > 0 && (
          <section className="section">
            <div className="section-heading">
              <div>
                <span className="section-kicker">VYRON CAMPAIGNS</span>
                <h2>إعلانات <span>المتجر</span></h2>
                <p>اكتشف أحدث الإعلانات والعروض.</p>
              </div>
            </div>
            <div className="vyron-banner-slider">
              {imageBanners[activeBannerIndex] && <article className="vyron-banner-card"
                key={imageBanners[activeBannerIndex].id}
                onClick={() => openBannerTarget(imageBanners[activeBannerIndex])}>
                <img src={imageBanners[activeBannerIndex].image_url} alt={imageBanners[activeBannerIndex].title || 'إعلان VYRON'} loading="lazy" />
                <div className="vyron-banner-overlay">
                  <h3>{imageBanners[activeBannerIndex].title}</h3>
                  {imageBanners[activeBannerIndex].description && <p>{imageBanners[activeBannerIndex].description}</p>}
                  {imageBanners[activeBannerIndex].button_text && <span>{imageBanners[activeBannerIndex].button_text}</span>}
                </div>
              </article>}
              {imageBanners.length > 1 && <div className="vyron-banner-controls">
                <button type="button" aria-label="الإعلان السابق" onClick={() => setActiveBannerIndex((index) => (index - 1 + imageBanners.length) % imageBanners.length)}>‹</button>
                <span>{activeBannerIndex + 1} / {imageBanners.length}</span>
                <button type="button" aria-label="الإعلان التالي" onClick={() => setActiveBannerIndex((index) => (index + 1) % imageBanners.length)}>›</button>
              </div>}
            </div>
          </section>
        )}

        <section className="features">
          <div className="feature"><div className="feature-icon"><Truck /></div>
            <div><strong>توصيل ومتابعة</strong><span>متابعة طلبك والتواصل معك</span></div></div>
          <div className="feature"><div className="feature-icon"><ShieldCheck /></div>
            <div><strong>تجربة موثوقة</strong><span>اهتمام بتفاصيل طلبك</span></div></div>
          <div className="feature"><div className="feature-icon"><Headphones /></div>
            <div><strong>خدمة العملاء</strong><span>نحن هنا لمساعدتك</span></div></div>
          <div className="feature"><div className="feature-icon"><Gem /></div>
            <div><strong>اختيارات مميزة</strong><span>أناقة تليق بك</span></div></div>
        </section>

        <section className="vyron-design-cta" style={{ display: storePage === 'home' ? undefined : 'none' }}>
          <div><span className="section-kicker">YOUR STYLE, YOUR WAY</span><h2>ما لقيت القطعة اللي ببالك؟</h2><p>أرسل لنا صورة أو وصف القطعة والمقاس، وفريق VYRON يتابع طلبك.</p></div>
          <button className="primary-button" onClick={() => setDesignRequestOpen(true)}>اطلب تصميمك أو قطعتك <ArrowLeft size={17}/></button>
        </section>

        <section className={`section categories-section ${storePage === 'category' ? 'category-page-active' : ''}`} id="categories" style={{ display: storePage === 'cart' ? 'none' : undefined }}>
          <div className="section-heading">
            <div>
              <span className="section-kicker">{storePage === 'category' ? 'VYRON COLLECTION' : 'EXPLORE VYRON'}</span>
              <h2>{storePage === 'category' ? (selectedCategoryData?.name || 'القسم') : <>تسوّق حسب <span>القسم</span></>}</h2>
              <p>{storePage === 'category' ? 'اختر أحد الفروع لاستعراض منتجاته فقط.' : 'اختر ما يناسب أسلوبك من عالم فيرون.'}</p>
            </div>
            <span className="section-number">{String(categories.length).padStart(2, '0')} CATEGORIES</span>
          </div>

          {storePage === 'category' && <button className="vyron-clear-category" onClick={goHome}>العودة إلى الأقسام الرئيسية</button>}
          {categoriesLoading
            ? <div className="vyron-status">جارٍ تحميل الأقسام...</div>
            : categoriesError
              ? <div className="vyron-status">{categoriesError}<br />
                <button onClick={refreshData} disabled={refreshing}><RefreshCw size={15} />إعادة المحاولة</button>
              </div>
              : (storePage === 'category' ? selectedSubcategories : categories).length === 0
                ? <div className="vyron-status">لا توجد أقسام فرعية ظاهرة حالياً.</div>
                : <div className="categories-grid">
                  {(storePage === 'category' ? selectedSubcategories : categories).map((category, index) => {
                    const Icon = getCategoryIcon(category.name);
                    return (
                      <button className={`category-card vyron-category-card ${selectedCategory === category.id ? 'selected' : ''}`}
                        key={category.id} onClick={() => openCategoryPage(category.id)}>
                        <div className="category-number">{String(index + 1).padStart(2, '0')}</div>
                        {category.image_url
                          ? <img className="vyron-category-image" src={category.image_url} alt={category.name} loading="lazy" />
                          : <div className="category-art"><Icon size={48} strokeWidth={1} /></div>}
                        <div className="category-info">
                          <div><h3>{category.name}</h3><p>اكتشف منتجات القسم</p></div>
                          <span className="category-arrow"><ChevronLeft size={20} /></span>
                        </div>
                      </button>
                    );
                  })}
                </div>}

          {false && selectedCategory && (
            <div className="vyron-subcategories">
              <button className="vyron-clear-category" onClick={clearCategory}>العودة إلى جميع الأقسام</button>
              {selectedSubcategories.length > 0 ? selectedSubcategories.map((sub) => (
                <button className="vyron-subcategory" key={sub.id}
                  onClick={() => openCategoryPage(sub.id)}>
                  {sub.name}
                </button>
              )) : <div className="vyron-status">لا توجد فروع ظاهرة لهذا القسم حالياً.</div>}
            </div>
          )}
        </section>

        {storePage === 'home' && activeLocalCampaigns.length > 0 && <section className="vyron-campaign-strip" aria-label="العروض الموسمية">{activeLocalCampaigns.map((campaign) => <article key={campaign.id}><span>عرض موسمي</span><strong>{campaign.title}</strong>{campaign.details && <p>{campaign.details}</p>}</article>)}</section>}

        <section className="collection-banner" style={{ display: storePage === 'home' ? undefined : 'none' }}>
          <div className="collection-content">
            <span>THE VYRON EXPERIENCE</span>
            <h2>تفاصيل صغيرة،<br />أناقة كبيرة.</h2>
            <p>اختيارات مميزة من عالم الأناقة الرجالية.</p>
            <button className="outline-button" onClick={() => scrollTo('new-arrivals')}>
              استكشف المتجر <ArrowLeft size={17} />
            </button>
          </div>
          <div className="collection-mark">V</div>
        </section>

        <section className="section products-section" id="new-arrivals" style={{ display: storePage === 'home' || (storePage === 'category' && selectedSubcategories.length === 0) ? undefined : 'none' }}>
          <div className="section-heading">
            <div>
              <span className="section-kicker">SELECTED FOR YOU</span>
              <h2>{selectedCategoryData ? selectedCategoryData.name
                : search.trim() ? 'نتائج البحث' : <>اكتشف <span>اختياراتنا</span></>}</h2>
              <p>{search.trim() ? `نتائج البحث عن: ${search}` : 'أحدث المنتجات المختارة من متجر VYRON.'}</p>
            </div>
            {selectedCategory && <button className="vyron-section-action" onClick={clearCategory}>عرض الكل</button>}
          </div>

          {selectedCategoryData && !selectedCategoryData.parent_id && selectedSubcategories.length > 0
            ? <div className="vyron-status">اختر أحد الفروع أعلاه لعرض منتجاته.</div>
            : productsLoading ? <div className="vyron-status">جارٍ تحميل المنتجات...</div>
            : productsError ? <div className="vyron-status">{productsError}
              <br /><button onClick={refreshData} disabled={refreshing}>إعادة المحاولة</button>
            </div>
              : latestProducts.length === 0
                ? <div className="empty-products">
                  <ShoppingBag size={35} strokeWidth={1} />
                  <h3>{search.trim() ? 'لم نعثر على منتجات مطابقة' : 'لا توجد منتجات حالياً'}</h3>
                  <p>{search.trim() ? 'جرّب البحث باسم المنتج أو بكلمة من وصفه.' : 'ستظهر المنتجات هنا عند إضافتها وإظهارها من لوحة الإدارة.'}</p>
                  {(search.trim() || selectedCategory) && <button className="outline-button" onClick={clearCategory}>عرض جميع المنتجات</button>}
                </div>
                : <div className="vyron-products-grid">{latestProducts.map(renderProduct)}</div>}
        </section>

        {storePage === 'home' && recentlyViewed.length > 0 && (
          <section className="section products-section">
            <div className="section-heading"><div><span className="section-kicker">RECENTLY VIEWED</span><h2>شاهدتها <span>مؤخراً</span></h2></div></div>
            <div className="vyron-products-grid">{recentlyViewed.map((product) => <button className="vyron-recent-card" key={product.id} onClick={() => openProductDetail(product)}>{product.image_url && <img src={product.image_url} alt={product.name}/>}<strong>{product.name}</strong></button>)}</div>
          </section>
        )}

        <section className="section products-section" id="offers" style={{ display: storePage === 'home' ? undefined : 'none' }}>
          <div className="section-heading">
            <div><span className="section-kicker">SPECIAL OFFERS</span>
              <h2>عروض <span>VYRON</span></h2>
              <p>المنتجات التي عليها خصومات فعالة حالياً.</p></div>
          </div>
          {productsLoading ? <div className="vyron-status">جارٍ تحميل العروض...</div>
            : productsError ? <div className="vyron-status">{productsError}</div>
              : offerProducts.length === 0
                ? <div className="empty-products"><Gem size={35} strokeWidth={1} />
                  <h3>لا توجد عروض حالياً</h3><p>ستظهر هنا المنتجات التي عليها خصومات فعالة.</p>
                </div>
                : <div className="vyron-products-grid">{offerProducts.map(renderProduct)}</div>}
        </section>

        <section className="newsletter" style={{ display: storePage === 'home' ? undefined : 'none' }}>
          <span className="section-kicker">WELCOME TO VYRON</span>
          <h2>كن جزءاً من <span>الأناقة.</span></h2>
          <p>VYRON STORE — متجر فيرون لتجهيزات أناقة الرجال.</p>
        </section>

        {storePage === 'home' && localOutfits.length > 0 && (
          <section className="section products-section vyron-bundles">
            <div className="section-heading"><div><span className="section-kicker">VYRON SETS</span><h2>الأطقم <span>المنسّقة</span></h2><p>اختر طقماً لإضافة المنتجات المرتبطة به إلى سلتك.</p></div></div>
            <div className="products-grid">
              {localOutfits.map(bundle => {
                const linked = (bundle.product_ids || []).map(id => products.find(p => String(p.id) === String(id))).filter(Boolean);
                return <article className="product-card" key={bundle.id}>
                  <div className="product-info"><h3>{bundle.name}</h3><p>{bundle.description || linked.map(p=>p.name).join('، ')}</p>
                    <small>{linked.length} منتجات مرتبطة</small>
                    <button className="vyron-admin-btn" disabled={!linked.length || linked.some(p=>p.ask_price || p.price == null)} onClick={()=>{linked.forEach(p=>addProductToCart(p, getProductSizes(p)[0] || '', getProductColors(p)[0] || ''));setCheckoutError('');}}>إضافة الطقم للسلة</button>
                  </div>
                </article>;
              })}
            </div>
            <p className="vyron-hint">الأطقم المحفوظة محلياً تظهر على هذا الجهاز فقط. تُضاف القطع بأسعارها الحالية؛ لا يُعتمد سعر طقم مخفّض قبل ربط الخصم والتحقق منه في الخادم.</p>
          </section>
        )}

        {storePage === 'cart' && (
          <section className="section products-section vyron-cart-page">
            <div className="section-heading"><div><span className="section-kicker">YOUR VYRON BAG</span><h2>سلة <span>التسوق</span></h2><p>راجع القطع والمقاسات والألوان قبل تأكيد طلبك.</p></div></div>
            <button className="vyron-clear-category" onClick={goHome}>متابعة التسوق</button>
            {checkoutError && <div className="vyron-cart-error">{checkoutError}</div>}
            {checkoutSuccess && <div className="vyron-cart-success">{checkoutSuccess}</div>}
            {!cart.length ? <div className="empty-products"><ShoppingBag size={35}/><h3>سلتك فارغة حالياً</h3><p>أضف المنتجات التي تناسبك وسنحتفظ بها على هذا الجهاز.</p><button className="vyron-admin-btn" onClick={goHome}>استكشف المنتجات</button></div> : <>
              <div className="vyron-cart-list">{cart.map((item) => <div className="vyron-cart-row" key={item.key}>
                {item.image_url && <img src={item.image_url} alt={item.product_name}/>}<div className="vyron-cart-details"><strong>{item.product_name}</strong><small>{item.size ? `المقاس: ${item.size} ` : ''}{item.color ? `اللون: ${item.color}` : ''}</small><small>{formatPrice(getCartItemPrice(item))} × {item.quantity}</small></div>
                <div className="vyron-cart-controls"><button aria-label="تقليل الكمية" onClick={() => changeCartQuantity(item.key,-1)}>−</button><b>{item.quantity}</b><button aria-label="زيادة الكمية" onClick={() => changeCartQuantity(item.key,1)}>+</button><button aria-label="حذف المنتج" onClick={() => removeCartItem(item.key)}>×</button></div>
                <strong>{formatPrice(getCartItemPrice(item) * item.quantity)}</strong>
              </div>)}</div>
              <div className="vyron-cart-total"><span>الإجمالي قبل تأكيد الطلب</span><strong>{formatPrice(cartTotal)}</strong></div>
              <div className="vyron-cart-page-actions"><button className="vyron-admin-btn" onClick={() => setCheckoutOpen(true)}>متابعة إلى إتمام الطلب</button><button className="vyron-secondary-btn" onClick={() => { if (window.confirm('هل تريد إفراغ السلة؟')) setCart([]); }}>إفراغ السلة</button></div>
              <p className="vyron-hint">لا يوجد دفع إلكتروني. يتم حفظ طلبك في المتجر ثم فتح واتساب لإرسال التفاصيل. الأسعار المعروضة بالليرة السورية.</p>
            </>}
          </section>
        )}
      </main>

      {sizeGuideOpen && (
        <div className="vyron-modal-backdrop" onClick={() => setSizeGuideOpen(false)}>
          <div className="vyron-modal vyron-size-guide" onClick={(event) => event.stopPropagation()}>
            <button className="vyron-secondary-btn" onClick={() => setSizeGuideOpen(false)}>إغلاق</button>
            <span className="section-kicker">VYRON FIT GUIDE</span><h2>دليل المقاسات الرجالية</h2>
            <p>اختر نوع المنتج لمراجعة المقاسات المتاحة. المقاسات التالية قوالب اختيار، أما القياسات بالسنتيمتر فهي إرشادية وقد تختلف حسب الشركة وقصة المنتج.</p>
            <h3>الملابس والأطقم الرياضية</h3>
            <div className="vyron-admin-table-wrap"><table className="vyron-admin-table"><thead><tr><th>المقاس</th><th>الصدر (سم)</th><th>الخصر (سم)</th></tr></thead><tbody>
              <tr><td>S</td><td>88–94</td><td>76–82</td></tr><tr><td>M</td><td>95–101</td><td>83–89</td></tr><tr><td>L</td><td>102–108</td><td>90–96</td></tr><tr><td>XL</td><td>109–115</td><td>97–103</td></tr><tr><td>XXL</td><td>116–124</td><td>104–112</td></tr>
            </tbody></table></div>
            <h3>الأحذية الرجالية</h3>
            <div className="vyron-size-chips">{SIZE_PRESETS.shoes.map((size) => <span key={size}>{size}</span>)}</div>
            <p>للأحذية، يُفضّل قياس طول القدم بالسنتيمتر ومطابقته مع جدول الشركة المصنّعة عند توفره.</p>
            <h3>الحقائب والإكسسوارات</h3><p>يمكن تحديد «مقاس واحد» أو ترك المقاس غير مطلوب حسب طبيعة المنتج.</p>
            <small>يمكن للمتجر اعتماد خيارات مختلفة لكل منتج، وإضافة مقاسات مخصصة عند الحاجة.</small>
          </div>
        </div>
      )}

      {designRequestOpen && (
        <div className="vyron-modal-backdrop" onClick={() => setDesignRequestOpen(false)}>
          <div className="vyron-modal" onClick={(event) => event.stopPropagation()}>
            <button className="vyron-secondary-btn" onClick={() => setDesignRequestOpen(false)}>إغلاق</button>
            <span className="section-kicker">CUSTOM REQUEST</span><h2>اطلب قطعتك الخاصة</h2>
            {designRequestError && <div className="vyron-cart-error">{designRequestError}</div>}
            <p className="vyron-muted">اكتب وصف القطعة أو التصميم. بعد فتح واتساب يمكنك إرفاق صورة القطعة يدوياً.</p>
            <div className="vyron-form">
              <label>وصف القطعة أو رابط مرجعي<textarea rows="4" value={designRequest.description} onChange={(event) => setDesignRequest({ ...designRequest, description: event.target.value })} placeholder="مثلاً: كنزة رياضية بلون أسود..."/></label>
              <label>المقاس المطلوب<input value={designRequest.size} onChange={(event) => setDesignRequest({ ...designRequest, size: event.target.value })} placeholder="مثلاً L أو 43"/></label>
              <label>رقم للتواصل (اختياري)<input inputMode="tel" value={designRequest.contact} onChange={(event) => setDesignRequest({ ...designRequest, contact: event.target.value })} placeholder="رقم الهاتف"/></label>
              <button className="vyron-admin-btn" type="button" onClick={sendDesignRequest}>متابعة عبر واتساب <MessageCircle size={16}/></button>
            </div>
          </div>
        </div>
      )}

      {selectedProductDetail && (
        <div className="vyron-modal-backdrop" onClick={() => setSelectedProductDetail(null)}>
          <div className="vyron-modal vyron-product-detail" onClick={(event) => event.stopPropagation()}>
            <button className="vyron-secondary-btn" onClick={() => setSelectedProductDetail(null)}><X size={15}/> إغلاق</button>
            {selectedProductDetail.image_url && <img src={selectedProductDetail.image_url} alt={selectedProductDetail.name} className="vyron-detail-image"/>}
            <span className="section-kicker">VYRON PRODUCT</span><h2>{selectedProductDetail.name}</h2>
            <p>{selectedProductDetail.description || 'تفاصيل المنتج من متجر فيرون.'}</p>
            <strong>{selectedProductDetail.ask_price ? 'استفسر عن السعر' : getProductPrice(selectedProductDetail) == null ? 'سعر الصرف غير مضبوط' : formatPrice(getProductPrice(selectedProductDetail))}</strong>
            <div className="vyron-detail-options">{getProductSizes(selectedProductDetail).map((size) => <span key={size}>{size}</span>)}</div>
            <div className="vyron-detail-options">{getProductColors(selectedProductDetail).map((color) => <span key={color}>{color}</span>)}</div>
            {getProductSizes(selectedProductDetail).length > 0 && <button className="vyron-size-guide-link" onClick={() => setSizeGuideOpen(true)}>دليل المقاسات</button>}
            <button className="vyron-admin-btn" onClick={() => { setSelectedProductDetail(null); setOptionProduct(selectedProductDetail); }}>اختيار الخيارات وإضافة للسلة</button>
          </div>
        </div>
      )}

      <footer className="footer" id="footer">
        <div className="footer-main">
          <div className="footer-brand">
            <div className="brand footer-logo"><span className="brand-name">VYRON</span><span className="brand-sub">STORE</span></div>
            <p>متجر فيرون لتجهيزات أناقة الرجال.</p>
            <span className="footer-motto">STYLE BEGINS WITH YOU.</span>
          </div>
          <div className="footer-links">
            <h4>روابط المتجر</h4><a href="#home">الرئيسية</a><a href="#categories">الأقسام</a>
            <a href="#new-arrivals">المنتجات</a><a href="#offers">العروض</a>
          </div>
          <div className="footer-links" id="cart-info">
            <h4>خدمة العملاء</h4>
            {storeSettings.contact_url ? <a href={storeSettings.contact_url} target="_blank" rel="noreferrer">تواصل معنا</a> : <p>يسعدنا خدمتك.</p>}
            {storeSettings.whatsapp_number && <a href={`https://wa.me/${storeSettings.whatsapp_number.replace(/[^0-9]/g, '')}`} target="_blank" rel="noreferrer">واتساب المتجر</a>}
          </div>
          <div className="footer-social">
            <h4>تابع VYRON</h4>
            <div className="social-icons">
              <a href="#footer" aria-label="Instagram"><Instagram /></a>
              {storeSettings.whatsapp_number && <a href={`https://wa.me/${storeSettings.whatsapp_number.replace(/[^0-9]/g, '')}`} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle /></a>}
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 VYRON STORE — جميع الحقوق محفوظة</span><span>صُنع للأناقة.</span>
        </div>
      </footer>

      {optionProduct && (
        <div className="vyron-modal-backdrop" onClick={() => setOptionProduct(null)}>
          <div className="vyron-modal" onClick={(e) => e.stopPropagation()}>
            <button className="vyron-secondary-btn" onClick={() => setOptionProduct(null)}>إغلاق</button>
            <h2>اختر خيارات المنتج</h2><h3>{optionProduct.name}</h3>
            {getProductSizes(optionProduct).length > 0 && <label>المقاس<select value={optionSize} onChange={(e) => setOptionSize(e.target.value)}><option value="">اختر المقاس</option>{getProductSizes(optionProduct).map((v) => <option key={v} value={v}>{v}</option>)}</select></label>}
            {getProductColors(optionProduct).length > 0 && <label>اللون<select value={optionColor} onChange={(e) => setOptionColor(e.target.value)}><option value="">اختر اللون</option>{getProductColors(optionProduct).map((v) => <option key={v} value={v}>{v}</option>)}</select></label>}
            <button className="vyron-admin-btn" onClick={() => { if ((getProductSizes(optionProduct).length && !optionSize) || (getProductColors(optionProduct).length && !optionColor)) return; addProductToCart(optionProduct, optionSize, optionColor); }}>إضافة للسلة</button>
          </div>
        </div>
      )}

      {cartOpen && (
        <div className="vyron-modal-backdrop" onClick={() => setCartOpen(false)}>
          <div className="vyron-modal" onClick={(e) => e.stopPropagation()}>
            <button className="vyron-secondary-btn" onClick={() => setCartOpen(false)}>إغلاق</button>
            <h2><ShoppingBag size={20} /> سلة التسوق ({cartCount})</h2>
            {checkoutError && <div className="vyron-cart-error">{checkoutError}</div>}
            {checkoutSuccess && <div className="vyron-cart-success">{checkoutSuccess}</div>}
            {!cart.length ? <p>السلة فارغة حالياً.</p> : <>
              <div className="vyron-cart-list">{cart.map((item) => <div className="vyron-cart-row" key={item.key}>
                {item.image_url && <img src={item.image_url} alt={item.product_name} />}
                <div className="vyron-cart-details"><strong>{item.product_name}</strong><small>{item.size ? `المقاس: ${item.size} ` : ''}{item.color ? `اللون: ${item.color}` : ''}</small><small>{formatPrice(getCartItemPrice(item))} × {item.quantity}</small></div>
                <div className="vyron-cart-controls"><button onClick={() => changeCartQuantity(item.key, -1)}>−</button><b>{item.quantity}</b><button onClick={() => changeCartQuantity(item.key, 1)}>+</button><button onClick={() => removeCartItem(item.key)}>×</button></div>
              </div>)}</div>
              <div className="vyron-cart-total"><span>الإجمالي</span><strong>{formatPrice(cartTotal)}</strong></div>
              <button className="vyron-admin-btn" onClick={() => { setCartOpen(false); setCheckoutOpen(true); }}>إتمام الطلب</button>
            </>}
          </div>
        </div>
      )}

      {checkoutOpen && (
        <div className="vyron-modal-backdrop" onClick={() => !checkoutLoading && setCheckoutOpen(false)}>
          <div className="vyron-modal" onClick={(e) => e.stopPropagation()}>
            <h2>إتمام الطلب</h2>
            {checkoutError && <div className="vyron-cart-error">{checkoutError}</div>}
            <form className="vyron-form" onSubmit={submitPublicOrder}>
              <div className="vyron-checkout-grid">
                <label>الاسم الكامل<input required maxLength="120" value={checkoutForm.customer_name} onChange={(e) => setCheckoutForm({ ...checkoutForm, customer_name: e.target.value })} /></label>
                <label>رقم الهاتف<input required type="tel" maxLength="30" value={checkoutForm.phone} onChange={(e) => setCheckoutForm({ ...checkoutForm, phone: e.target.value })} /></label>
                <label>المحافظة<input required maxLength="100" value={checkoutForm.governorate} onChange={(e) => setCheckoutForm({ ...checkoutForm, governorate: e.target.value })} /></label>
                <label>المنطقة<input required maxLength="150" value={checkoutForm.area} onChange={(e) => setCheckoutForm({ ...checkoutForm, area: e.target.value })} /></label>
              </div>
              <p>تُحفظ بيانات الطلب أولاً في المتجر. بعد نجاح الحفظ يمكن فتح واتساب لإرسال التفاصيل يدوياً.</p>
              <div className="vyron-form-actions"><button className="vyron-admin-btn" disabled={checkoutLoading}>{checkoutLoading ? 'جارٍ حفظ الطلب...' : 'تأكيد وحفظ الطلب'}</button><button type="button" className="vyron-secondary-btn" disabled={checkoutLoading} onClick={() => setCheckoutOpen(false)}>رجوع</button></div>
            </form>
          </div>
        </div>
      )}

      {/* تسجيل الدخول */}
      {loginOpen && (
        <div className="vyron-modal-backdrop" onClick={() => setLoginOpen(false)}>
          <div className="vyron-modal" onClick={(e) => e.stopPropagation()}>
            <h2><Lock size={20} /> دخول الإدارة</h2>
            <form className="vyron-form" onSubmit={handleLogin}>
              {loginError && <div className="vyron-error">{loginError}</div>}
              <label>البريد الإلكتروني
                <input type="email" value={loginEmail} required
                  onChange={(e) => setLoginEmail(e.target.value)} placeholder="البريد الإلكتروني" />
              </label>
              <label>كلمة المرور
                <input type="password" value={loginPassword} required
                  onChange={(e) => setLoginPassword(e.target.value)} placeholder="كلمة المرور" />
              </label>
              <div className="vyron-form-actions">
                <button className="vyron-admin-btn" type="submit" disabled={loginLoading}>
                  {loginLoading ? 'جارٍ الدخول...' : 'تسجيل الدخول'}
                </button>
                <button className="vyron-secondary-btn" type="button" onClick={() => setLoginOpen(false)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* لوحة الإدارة */}
      {dashboardOpen && isStaff && (
        <div className="vyron-dashboard">
          <div className="vyron-dashboard-inner">
            <div className="vyron-dashboard-head">
              <div>
                <h2>VYRON STORE — لوحة الإدارة</h2>
                <p>{profile.full_name || session?.user?.email} — {isOwner ? 'مدير المتجر' : 'شريك'}</p>
              </div>
              <div className="vyron-dashboard-actions">
                <button className="vyron-secondary-btn" onClick={refreshData} disabled={refreshing}>
                  <RefreshCw size={15} /> تحديث البيانات
                </button>
                <button className="vyron-secondary-btn" onClick={() => setDashboardOpen(false)}>
                  <X size={15} /> إغلاق
                </button>
                <button className="vyron-secondary-btn" onClick={handleLogout}>
                  <LogOut size={15} /> تسجيل الخروج
                </button>
              </div>
            </div>

            <div className="vyron-tabs">
              <button className={`vyron-tab ${adminTab === 'products' ? 'active' : ''}`}
                onClick={() => { setAdminTab('products'); clearMessages(); }}>
                <Package size={15} /> المنتجات
              </button>
              <button className={`vyron-tab ${adminTab === 'orders' ? 'active' : ''}`}
                onClick={() => { setAdminTab('orders'); clearMessages(); }}>
                <ClipboardList size={15} /> الطلبات ({orders.length})
              </button>
              <button className={`vyron-tab ${adminTab === 'suppliers' ? 'active' : ''}`}
                onClick={() => { setAdminTab('suppliers'); clearMessages(); }}>
                <TruckIcon size={15} /> الموردون والمشتريات
              </button>
              <button className={`vyron-tab ${adminTab === 'inventory' ? 'active' : ''}`}
                onClick={() => { setAdminTab('inventory'); clearMessages(); }}>
                <Package size={15} /> المخزون
              </button>
              <button className={`vyron-tab ${adminTab === 'sales' ? 'active' : ''}`}
                onClick={() => { setAdminTab('sales'); clearMessages(); }}>
                <ShoppingBag size={15} /> المبيعات الداخلية
              </button>
              <button className={`vyron-tab ${adminTab === 'dashboard' ? 'active' : ''}`} onClick={() => { setAdminTab('dashboard'); clearMessages(); }}><LayoutDashboard size={15} /> نظرة عامة</button>
              <button className={`vyron-tab ${adminTab === 'prep' ? 'active' : ''}`} onClick={() => { setAdminTab('prep'); clearMessages(); }}><ClipboardList size={15} /> مراحل التجهيز</button>
              <button className={`vyron-tab ${adminTab === 'returns' ? 'active' : ''}`} onClick={() => { setAdminTab('returns'); clearMessages(); }}><RefreshCw size={15} /> المرتجعات</button>
              <button className={`vyron-tab ${adminTab === 'activity' ? 'active' : ''}`} onClick={() => { setAdminTab('activity'); clearMessages(); }}><Eye size={15} /> آخر النشاطات</button>

              {isOwner && (
                <>
                  <button className={`vyron-tab ${adminTab === 'categories' ? 'active' : ''}`}
                    onClick={() => { setAdminTab('categories'); clearMessages(); }}>
                    <Layers size={15} /> الأقسام
                  </button>
                  <button className={`vyron-tab ${adminTab === 'banners' ? 'active' : ''}`}
                    onClick={() => { setAdminTab('banners'); clearMessages(); }}>
                    <ImageIcon size={15} /> البنرات والإعلانات
                  </button>
                  <button className={`vyron-tab ${adminTab === 'partners' ? 'active' : ''}`}
                    onClick={() => { setAdminTab('partners'); clearMessages(); }}>
                    <Users size={15} /> إدارة الشركاء
                  </button>
                  <button className={`vyron-tab ${adminTab === 'settings' ? 'active' : ''}`}
                    onClick={() => { setAdminTab('settings'); setSettingsForm(storeSettings); clearMessages(); }}>
                    <Phone size={15} /> إعدادات التواصل
                  </button>
                  <button className={`vyron-tab ${adminTab === 'store-ops' ? 'active' : ''}`} onClick={() => { setAdminTab('store-ops'); clearMessages(); }}>
                    <Clock size={15} /> أوقات العمل
                  </button>
                  <button className={`vyron-tab ${adminTab === 'outfits' ? 'active' : ''}`} onClick={() => { setAdminTab('outfits'); clearMessages(); }}><Layers size={15} /> الأطقم</button>
                  <button className={`vyron-tab ${adminTab === 'coupons' ? 'active' : ''}`} onClick={() => { setAdminTab('coupons'); clearMessages(); }}><Sparkles size={15} /> الكوبونات</button>
                  <button className={`vyron-tab ${adminTab === 'offers' ? 'active' : ''}`} onClick={() => { setAdminTab('offers'); clearMessages(); }}><Gem size={15} /> العروض الموسمية</button>
                  <button className={`vyron-tab ${adminTab === 'finance' ? 'active' : ''}`} onClick={() => { setAdminTab('finance'); clearMessages(); }}><ShieldCheck size={15} /> المالية</button>
                  <button className={`vyron-tab ${adminTab === 'invoices' ? 'active' : ''}`} onClick={() => { setAdminTab('invoices'); clearMessages(); }}><ClipboardList size={15} /> الفواتير</button>
                  <button className={`vyron-tab ${adminTab === 'purchases' ? 'active' : ''}`} onClick={() => { setAdminTab('purchases'); clearMessages(); }}><ShoppingBag size={15} /> المشتريات</button>
                  <button className={`vyron-tab ${adminTab === 'inventory' ? 'active' : ''}`} onClick={() => { setAdminTab('inventory'); clearMessages(); }}><Package size={15} /> حركة المخزون</button>
                  <button className={`vyron-tab ${adminTab === 'reports' ? 'active' : ''}`} onClick={() => { setAdminTab('reports'); clearMessages(); }}><ClipboardList size={15} /> التقارير</button>
                  <button className={`vyron-tab ${adminTab === 'supplier-score' ? 'active' : ''}`} onClick={() => { setAdminTab('supplier-score'); clearMessages(); }}><TruckIcon size={15} /> تقييم الموردين</button>
                  <button className={`vyron-tab ${adminTab === 'customer-insights' ? 'active' : ''}`} onClick={() => { setAdminTab('customer-insights'); clearMessages(); }}><Users size={15} /> تجربة العميل</button>
                  <button className={`vyron-tab ${adminTab === 'size-guide' ? 'active' : ''}`} onClick={() => { setAdminTab('size-guide'); clearMessages(); }}><Ruler size={15} /> دليل المقاسات</button>
                  <button className={`vyron-tab ${adminTab === 'stock-alerts' ? 'active' : ''}`} onClick={() => { setAdminTab('stock-alerts'); clearMessages(); }}><AlertTriangle size={15} /> تنبيهات المخزون</button>
                </>
              )}
            </div>

            {adminError && <div className="vyron-error" style={{ marginBottom: 12 }}>{adminError}</div>}
            {adminMessage && <div className="vyron-success" style={{ marginBottom: 12 }}>{adminMessage}</div>}
            {uploading && <div className="vyron-success" style={{ marginBottom: 12 }}>جارٍ رفع الصورة...</div>}

            {adminTab === 'finance' && isOwner
              ? <FinanceWorkspace supabase={supabase} staffProfiles={staffProfiles} />
              : <AdminExtensions tab={adminTab} isOwner={isOwner} products={adminProducts.length ? adminProducts : products} />}

            {/* إعدادات التواصل */}
            {adminTab === 'settings' && isOwner && (
              <section className="vyron-admin-section">
                <div className="vyron-admin-toolbar"><h3>إعدادات التواصل مع الزبائن</h3></div>
                <form className="vyron-form" onSubmit={saveStoreSettings}>
                  <label>رقم واتساب استقبال الطلبات (رمز الدولة ثم الرقم، دون +)
                    <input inputMode="numeric" value={settingsForm.whatsapp_number}
                      onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp_number: e.target.value })}
                      placeholder="مثال: 9639XXXXXXXX" />
                  </label>
                  <label>سعر صرف الدولار مقابل الليرة السورية
                    <input type="number" min="0" step="0.01" value={settingsForm.exchange_rate ?? ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, exchange_rate: e.target.value })}
                      placeholder="أدخل سعر الصرف الحالي" />
                  </label>
                  <small>يُطبّق سعر الصرف على المنتجات المسعّرة بالدولار فقط. أسعار المنتجات بالليرة لا تتغير.</small>
                  <label>رابط «تواصل معنا» (اختياري)
                    <input type="url" value={settingsForm.contact_url}
                      onChange={(e) => setSettingsForm({ ...settingsForm, contact_url: e.target.value })}
                      placeholder="https://..." />
                  </label>
                  <small>إذا تركت رابط التواصل فارغاً فلن يظهر زر للزبائن.</small>
                  <div className="vyron-form-actions">
                    <button className="vyron-admin-btn" disabled={saving}><Save size={15} />{saving ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}</button>
                  </div>
                </form>
              </section>
            )}

            {/* الطلبات */}
            {adminTab === 'orders' && (
              <>
                <div className="vyron-admin-toolbar">
                  <h3>إدارة الطلبات — {filteredOrders.length} طلب</h3>
                  <select className="vyron-filter" value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value)}>
                    <option value="all">كل الحالات</option>
                    {Object.entries(ORDER_STATUSES).map(([key, label]) =>
                      <option key={key} value={key}>{label}</option>)}
                  </select>
                </div>

                {orders.length === 0
                  ? <div className="vyron-empty-admin">لا توجد طلبات حالياً أو لا يمكن تحميلها.</div>
                  : filteredOrders.length === 0
                    ? <div className="vyron-empty-admin">لا توجد طلبات بهذه الحالة.</div>
                    : <div className="vyron-admin-table-wrap">
                      <table className="vyron-admin-table">
                        <thead><tr>
                          <th>رقم الطلب</th><th>الزبون</th><th>الهاتف</th>
                          <th>المحافظة / المنطقة</th><th>المنتجات</th><th>الإجمالي</th><th>الحالة</th><th>التاريخ</th><th>التفاصيل</th>
                        </tr></thead>
                        <tbody>
                          {filteredOrders.map((order) => (
                            <tr key={order.id}>
                              <td>#{order.order_number}</td>
                              <td>{order.customer_name}</td>
                              <td>{order.phone}</td>
                              <td>{order.governorate} / {order.area}</td>
                              <td><div className="vyron-order-list-products">{getOrderItems(order.id).slice(0, 3).map((item) => {
                                const image = item.image_url || (products.find((product) => product.id === item.product_id) || adminProducts.find((product) => product.id === item.product_id))?.image_url;
                                return <div className="vyron-order-list-product" key={item.id}>{image ? <img src={image} alt={item.product_name || 'المنتج'} loading="lazy"/> : <span className="vyron-order-thumb-empty"><Package size={13}/></span>}<span>{item.product_name || 'منتج'} × {item.quantity}</span></div>;
                              })}{getOrderItems(order.id).length > 3 && <small>+{getOrderItems(order.id).length - 3} منتجات</small>}</div></td>
                              <td>{formatPrice(order.total)}</td>
                              <td>{ORDER_STATUSES[order.status] || order.status}</td>
                              <td>{new Date(order.created_at).toLocaleDateString('ar')}</td>
                              <td>
                                <button className="vyron-small-action gold"
                                  onClick={() => setSelectedOrder(order)}>
                                  <Eye size={13} /> عرض الطلب
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>}

                {selectedOrder && (
                  <div className="vyron-order-detail">
                    <div className="vyron-admin-toolbar">
                      <h4>تفاصيل الطلب #{selectedOrder.order_number}</h4>
                      <button className="vyron-secondary-btn" onClick={() => setSelectedOrder(null)}>
                        <X size={14} /> إغلاق التفاصيل
                      </button>
                    </div>

                    <div className="vyron-order-grid">
                      <div className="vyron-info-box"><small>اسم الزبون</small><strong>{selectedOrder.customer_name}</strong></div>
                      <div className="vyron-info-box"><small>رقم الهاتف</small><strong>{selectedOrder.phone}</strong></div>
                      <div className="vyron-info-box"><small>المحافظة</small><strong>{selectedOrder.governorate}</strong></div>
                      <div className="vyron-info-box"><small>المنطقة</small><strong>{selectedOrder.area}</strong></div>
                      <div className="vyron-info-box"><small>الإجمالي</small><strong>{formatPrice(selectedOrder.total)}</strong></div>
                      <div className="vyron-info-box"><small>تاريخ الطلب</small><strong>{new Date(selectedOrder.created_at).toLocaleString('ar')}</strong></div>
                    </div>

                    <div className="vyron-order-links">
                      <a href={getWhatsAppLink(selectedOrder.phone)} target="_blank" rel="noreferrer">
                        <MessageCircle size={15} /> تواصل عبر واتساب
                      </a>
                      <a href={`tel:${selectedOrder.phone}`}>
                        <Phone size={15} /> اتصال هاتفي
                      </a>
                    </div>

                    <h4>المنتجات المطلوبة</h4>
                    {getOrderItems(selectedOrder.id).length === 0
                      ? <div className="vyron-empty-admin">لا توجد تفاصيل منتجات لهذا الطلب.</div>
                      : getOrderItems(selectedOrder.id).map((item) => (
                        <div className="vyron-order-item" key={item.id}>
                          <div className="vyron-order-item-product">
                            {(item.image_url || (products.find((product) => product.id === item.product_id) || adminProducts.find((product) => product.id === item.product_id))?.image_url) && <img className="vyron-order-thumb" src={item.image_url || (products.find((product) => product.id === item.product_id) || adminProducts.find((product) => product.id === item.product_id))?.image_url} alt={item.product_name || 'المنتج'} loading="lazy"/>}
                            <div><strong>{item.product_name}</strong>
                            <div style={{ color: '#999', marginTop: 5 }}>
                              الكمية: {item.quantity}
                              {item.size ? ` — المقاس: ${item.size}` : ''}
                              {item.color ? ` — اللون: ${item.color}` : ''}
                            </div></div>
                          </div>
                          <strong>{formatPrice(Number(item.unit_price || 0) * Number(item.quantity || 0))}</strong>
                        </div>
                      ))}

                    <div className="vyron-admin-toolbar" style={{ marginTop: 18 }}>
                      <h4>تحديث حالة الطلب</h4>
                      <select className="vyron-filter"
                        value={selectedOrder.status}
                        disabled={saving}
                        onChange={(e) => updateOrderStatus(selectedOrder, e.target.value)}>
                        {Object.entries(ORDER_STATUSES).map(([key, label]) =>
                          <option key={key} value={key}>{label}</option>)}
                      </select>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* الموردون والمشتريات */}
            {adminTab === 'suppliers' && (
              <>
                <div className="vyron-subtabs">
                  <button className={`vyron-subtab ${supplierSubTab === 'suppliers' ? 'active' : ''}`}
                    onClick={() => setSupplierSubTab('suppliers')}>
                    بيانات الموردين ({suppliers.length})
                  </button>
                  <button className={`vyron-subtab ${supplierSubTab === 'purchases' ? 'active' : ''}`}
                    onClick={() => setSupplierSubTab('purchases')}>
                    سجل المشتريات ({purchases.length})
                  </button>
                </div>

                {supplierSubTab === 'suppliers' && (
                  <>
                    <div className="vyron-admin-toolbar">
                      <h3>إدارة الموردين</h3>
                      <button className="vyron-admin-btn" onClick={openNewSupplier}>
                        <Plus size={15} /> إضافة مورد
                      </button>
                    </div>
                    {suppliers.length === 0
                      ? <div className="vyron-empty-admin">لا يوجد موردون مضافون بعد.</div>
                      : <div className="vyron-admin-table-wrap">
                        <table className="vyron-admin-table">
                          <thead><tr>
                            <th>اسم المورد</th><th>الهاتف</th><th>المدينة / البلد</th>
                            <th>أنواع المنتجات</th><th>ملاحظات</th><th>الإجراءات</th>
                          </tr></thead>
                          <tbody>
                            {suppliers.map((supplier) => (
                              <tr key={supplier.id}>
                                <td>{supplier.name}</td>
                                <td>{supplier.phone}</td>
                                <td>{supplier.city_country || '—'}</td>
                                <td>{(supplier.product_types || []).join('، ') || '—'}</td>
                                <td>{supplier.notes || '—'}</td>
                                <td><div className="vyron-row-actions">
                                  <button className="vyron-small-action gold"
                                    onClick={() => openEditSupplier(supplier)}>
                                    <Pencil size={13} /> تعديل
                                  </button>
                                  <button className="vyron-small-action"
                                    onClick={() => openNewPurchase(supplier)}>
                                    <Plus size={13} /> تسجيل شراء
                                  </button>
                                  <button className="vyron-small-action danger"
                                    onClick={() => deleteSupplier(supplier)}>
                                    <Trash2 size={13} /> حذف
                                  </button>
                                </div></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>}
                  </>
                )}

                {supplierSubTab === 'purchases' && (
                  <>
                    <div className="vyron-admin-toolbar">
                      <h3>سجل مشتريات الموردين</h3>
                      <button className="vyron-admin-btn" onClick={() => openNewPurchase()}>
                        <Plus size={15} /> تسجيل عملية شراء
                      </button>
                    </div>
                    {purchases.length === 0
                      ? <div className="vyron-empty-admin">لا توجد عمليات شراء مسجلة.</div>
                      : <div className="vyron-admin-table-wrap">
                        <table className="vyron-admin-table">
                          <thead><tr>
                            <th>المورد</th><th>المنتج</th><th>الكمية</th>
                            <th>سعر الوحدة</th><th>التكاليف الإضافية</th><th>الإجمالي</th><th>التاريخ</th><th>ملاحظات</th><th>الإجراءات</th>
                          </tr></thead>
                          <tbody>
                            {purchases.map((purchase) => {
                              const supplier = suppliers.find((item) => item.id === purchase.supplier_id);
                              return (
                                <tr key={purchase.id}>
                                  <td>{supplier?.name || 'مورد غير معروف'}</td>
                                  <td>{purchase.product_name}</td>
                                  <td>{purchase.quantity}</td>
                                  <td>{formatPrice(purchase.unit_purchase_price)}</td>
                                  <td>{formatPrice(purchase.extra_cost_total || 0)}</td>
                                  <td>{formatPrice(Number(purchase.quantity) * Number(purchase.unit_purchase_price) + Number(purchase.extra_cost_total || 0))}</td>
                                  <td>{purchase.purchased_at}</td>
                                  <td>{purchase.notes || '—'}</td>
                                  <td>{purchase.product_id
                                    ? <span className="vyron-pill">مُرحّلة للمخزون — غير قابلة للتعديل</span>
                                    : <div className="vyron-row-actions">
                                      <button className="vyron-small-action gold" onClick={() => openEditPurchase(purchase)}><Pencil size={13} /> تعديل</button>
                                      <button className="vyron-small-action danger" onClick={() => deletePurchase(purchase)}><Trash2 size={13} /> حذف</button>
                                    </div>}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>}
                  </>
                )}
              </>
            )}

            {/* المخزون وحركاته */}
            {adminTab === 'inventory' && (
              <>
                <div className="vyron-admin-toolbar"><h3>المخزون الحالي</h3><span>إجمالي المنتجات: {adminProducts.length}</span></div>
                <div className="vyron-admin-table-wrap">
                  <table className="vyron-admin-table">
                    <thead><tr><th>المنتج</th><th>الكمية المتوفرة</th><th>متوسط تكلفة القطعة</th><th>قيمة المخزون</th></tr></thead>
                    <tbody>{adminProducts.map((product) => (
                      <tr key={product.id}>
                        <td>{product.name}</td>
                        <td><strong>{Number(product.stock_quantity || 0)}</strong>{Number(product.stock_quantity || 0) <= 3 && <span className="vyron-pill off" style={{ marginRight: 8 }}>مخزون منخفض</span>}</td>
                        <td>{formatPrice(product.stock_average_cost || 0)}</td>
                        <td>{formatPrice(Number(product.stock_quantity || 0) * Number(product.stock_average_cost || 0))}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                <div className="vyron-admin-toolbar" style={{ marginTop: 24 }}><h3>تعديل رصيد المخزون</h3></div>
                <form className="vyron-form" onSubmit={adjustStock}>
                  <label>المنتج<select required value={stockAdjustForm.product_id} onChange={(e) => setStockAdjustForm({ ...stockAdjustForm, product_id: e.target.value })}><option value="">اختر المنتج</option>{adminProducts.map((p) => <option key={p.id} value={p.id}>{p.name} — المتوفر {p.stock_quantity || 0}</option>)}</select></label>
                  <label>الكمية (+ زيادة / - نقصان)<input required type="number" step="1" value={stockAdjustForm.quantity_change} onChange={(e) => setStockAdjustForm({ ...stockAdjustForm, quantity_change: e.target.value })} placeholder="مثال: 5 أو -2" /></label>
                  <label>سبب التعديل<input required value={stockAdjustForm.notes} onChange={(e) => setStockAdjustForm({ ...stockAdjustForm, notes: e.target.value })} placeholder="جرد، تلف، كمية افتتاحية..." /></label>
                  <div className="vyron-form-actions"><button className="vyron-admin-btn" disabled={saving}><Save size={15} /> حفظ حركة المخزون</button></div>
                </form>
                <div className="vyron-admin-toolbar" style={{ marginTop: 24 }}><h3>آخر حركات المخزون</h3></div>
                <div className="vyron-admin-table-wrap"><table className="vyron-admin-table">
                  <thead><tr><th>التاريخ</th><th>المنتج</th><th>نوع الحركة</th><th>الكمية</th><th>تكلفة الوحدة</th><th>ملاحظات</th></tr></thead>
                  <tbody>{stockMovements.map((movement) => {
                    const product = adminProducts.find((p) => p.id === movement.product_id);
                    const labels = { purchase: 'شراء مورد', internal_sale: 'بيع داخلي', website_order: 'تسليم طلب موقع', adjustment: 'تعديل يدوي' };
                    return <tr key={movement.id}><td>{new Date(movement.created_at).toLocaleString('ar')}</td><td>{product?.name || 'منتج محذوف'}</td><td>{labels[movement.movement_type] || movement.movement_type}</td><td>{movement.quantity_change > 0 ? `+${movement.quantity_change}` : movement.quantity_change}</td><td>{formatPrice(movement.unit_cost)}</td><td>{movement.notes || '—'}</td></tr>;
                  })}</tbody>
                </table></div>
              </>
            )}

            {/* المبيعات الداخلية */}
            {adminTab === 'sales' && (
              <>
                <div className="vyron-admin-toolbar"><h3>تسجيل مبيعة داخلية</h3><span>يتم خصم الكمية وحساب الربح تلقائياً</span></div>
                <form className="vyron-form" onSubmit={createInternalSale}>
                  <label>المنتج<select required value={saleForm.product_id} onChange={(e) => {
                    const product = adminProducts.find((p) => p.id === e.target.value);
                    setSaleForm({ ...saleForm, product_id: e.target.value, unit_sale_price: product?.price == null ? '' : String(product.price) });
                  }}><option value="">اختر المنتج</option>{adminProducts.map((p) => <option key={p.id} value={p.id}>{p.name} — المتوفر {p.stock_quantity || 0}</option>)}</select></label>
                  <label>الكمية<input required type="number" min="1" step="1" value={saleForm.quantity} onChange={(e) => setSaleForm({ ...saleForm, quantity: e.target.value })} /></label>
                  <label>سعر بيع القطعة بالدولار<input required type="number" min="0" step="0.01" value={saleForm.unit_sale_price} onChange={(e) => setSaleForm({ ...saleForm, unit_sale_price: e.target.value })} /></label>
                  <label>ملاحظات<input value={saleForm.notes} onChange={(e) => setSaleForm({ ...saleForm, notes: e.target.value })} /></label>
                  <div className="vyron-form-actions"><button className="vyron-admin-btn" disabled={saving}><Save size={15} /> {saving ? 'جارٍ التسجيل...' : 'تسجيل البيع وخصم المخزون'}</button></div>
                </form>
                <div className="vyron-admin-toolbar" style={{ marginTop: 24 }}><h3>سجل المبيعات الداخلية</h3></div>
                <div className="vyron-admin-table-wrap"><table className="vyron-admin-table">
                  <thead><tr><th>التاريخ</th><th>إجمالي البيع</th><th>تكلفة البضاعة</th><th>الربح</th><th>ملاحظات</th></tr></thead>
                  <tbody>{internalSales.map((sale) => <tr key={sale.id}><td>{new Date(sale.created_at).toLocaleString('ar')}</td><td>{formatPrice(sale.total_amount)}</td><td>{formatPrice(sale.cost_amount)}</td><td>{formatPrice(sale.profit_amount)}</td><td>{sale.notes || '—'}</td></tr>)}</tbody>
                </table></div>
              </>
            )}
            {/* إدارة الشركاء */}
            {adminTab === 'partners' && isOwner && <PartnerManager supabase={supabase} partners={staffProfiles} onRefresh={loadAdminData} />}

            {/* الأقسام */}
            {adminTab === 'categories' && isOwner && (
              <>
                <div className="vyron-admin-toolbar">
                  <h3>إدارة الأقسام</h3>
                  <button className="vyron-admin-btn" onClick={openNewCategory}><Plus size={16} /> إضافة قسم</button>
                </div>
                {adminCategories.length === 0
                  ? <div className="vyron-empty-admin">لا توجد أقسام مضافة بعد.</div>
                  : <div className="vyron-admin-table-wrap">
                    <table className="vyron-admin-table">
                      <thead><tr><th>اسم القسم</th><th>النوع</th><th>الترتيب</th><th>الحالة</th><th>الإجراءات</th></tr></thead>
                      <tbody>
                        {adminCategories.map((category) => (
                          <tr key={category.id}>
                            <td>{category.name}</td>
                            <td>{category.parent_id ? 'فرعي' : 'رئيسي'}</td>
                            <td>{category.sort_order}</td>
                            <td><span className={`vyron-pill ${category.visible ? '' : 'off'}`}>{category.visible ? 'ظاهر' : 'مخفي'}</span></td>
                            <td><div className="vyron-row-actions">
                              <button className="vyron-small-action gold" onClick={() => openEditCategory(category)}><Pencil size={13} /> تعديل</button>
                              <button className="vyron-small-action" onClick={() => toggleCategoryVisibility(category)}>
                                {category.visible ? <EyeOff size={13} /> : <Eye size={13} />}
                                {category.visible ? 'إخفاء' : 'إظهار'}
                              </button>
                              <button className="vyron-small-action danger" onClick={() => deleteCategory(category)}><Trash2 size={13} /> حذف</button>
                            </div></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>}
              </>
            )}

            {/* المنتجات */}
            {adminTab === 'products' && (
              <>
                <div className="vyron-admin-toolbar">
                  <h3>إدارة المنتجات</h3>
                  <button className="vyron-admin-btn" onClick={openNewProduct}><Plus size={16} /> إضافة منتج</button>
                </div>
                {adminProducts.length === 0
                  ? <div className="vyron-empty-admin">لا توجد منتجات مضافة بعد.</div>
                  : <div className="vyron-admin-table-wrap">
                    <table className="vyron-admin-table">
                      <thead><tr><th>المنتج</th><th>السعر</th><th>المخزون</th><th>القسم</th><th>الحالة</th><th>الإجراءات</th></tr></thead>
                      <tbody>
                        {adminProducts.map((product) => (
                          <tr key={product.id}>
                            <td>{product.name}</td>
                            <td>{product.ask_price ? 'استفسار' : `${Number(isDiscountActive(product) ? product.discount_price : product.price || 0).toLocaleString('en-US')} ${product.sale_currency === 'USD' ? '$' : 'ل.س'}`}</td>
                            <td>{Number(product.stock_quantity || 0)} قطعة</td>
                            <td>{allCategories.find((c) => c.id === product.category_id)?.name || '—'}</td>
                            <td><span className={`vyron-pill ${product.visible ? '' : 'off'}`}>{product.visible ? 'ظاهر' : 'مخفي'}</span></td>
                            <td><div className="vyron-row-actions">
                              <button className="vyron-small-action gold" onClick={() => openEditProduct(product)}><Pencil size={13} /> تعديل</button>
                              <button className="vyron-small-action" onClick={() => toggleProductVisibility(product)}>
                                {product.visible ? <EyeOff size={13} /> : <Eye size={13} />}
                                {product.visible ? 'إخفاء' : 'إظهار'}
                              </button>
                              <button className="vyron-small-action danger" onClick={() => deleteProduct(product)}><Trash2 size={13} /> حذف</button>
                            </div></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>}
              </>
            )}

            {/* البنرات */}
            {adminTab === 'banners' && isOwner && (
              <>
                <div className="vyron-admin-toolbar">
                  <h3>إدارة البنرات والإعلانات</h3>
                  <button className="vyron-admin-btn" onClick={openNewBanner}><Plus size={16} /> إضافة إعلان</button>
                </div>
                {adminBanners.length === 0
                  ? <div className="vyron-empty-admin">لا توجد إعلانات بعد.</div>
                  : <div className="vyron-admin-table-wrap">
                    <table className="vyron-admin-table">
                      <thead><tr><th>الإعلان</th><th>الصورة</th><th>الترتيب</th><th>الحالة</th><th>الإجراءات</th></tr></thead>
                      <tbody>
                        {adminBanners.map((banner) => (
                          <tr key={banner.id}>
                            <td>{banner.title}</td>
                            <td>{banner.image_url ? 'موجودة' : 'بدون صورة'}</td>
                            <td>{banner.sort_order}</td>
                            <td><span className={`vyron-pill ${banner.visible ? '' : 'off'}`}>{banner.visible ? 'ظاهر' : 'مخفي'}</span></td>
                            <td><div className="vyron-row-actions">
                              <button className="vyron-small-action gold" onClick={() => openEditBanner(banner)}><Pencil size={13} /> تعديل</button>
                              <button className="vyron-small-action" onClick={() => toggleBannerVisibility(banner)}>
                                {banner.visible ? <EyeOff size={13} /> : <Eye size={13} />}
                                {banner.visible ? 'إخفاء' : 'إظهار'}
                              </button>
                              <button className="vyron-small-action danger" onClick={() => deleteBanner(banner)}><Trash2 size={13} /> حذف</button>
                            </div></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>}
              </>
            )}
          </div>
        </div>
      )}

      {/* نموذج القسم */}
      {categoryFormOpen && isOwner && (
        <div className="vyron-modal-backdrop" onClick={() => setCategoryFormOpen(false)}>
          <div className="vyron-modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editingCategory ? 'تعديل القسم' : 'إضافة قسم جديد'}</h2>
            <form className="vyron-form" onSubmit={saveCategory}>
              <label>اسم القسم
                <input value={categoryForm.name} required
                  onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} />
              </label>
              <label>القسم الرئيسي (اتركه فارغاً لإنشاء قسم رئيسي)
                <select value={categoryForm.parent_id}
                  onChange={(e) => setCategoryForm({ ...categoryForm, parent_id: e.target.value })}>
                  <option value="">قسم رئيسي</option>
                  {allCategories.filter((c) => !c.parent_id && c.id !== editingCategory?.id).map((c) =>
                    <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label>رابط الصورة (اختياري)
                <input value={categoryForm.image_url}
                  onChange={(e) => setCategoryForm({ ...categoryForm, image_url: e.target.value })}
                  placeholder="https://..." />
              </label>
              {imagePicker(setCategoryForm, 'image_url', 'categories', categoryForm.image_url)}
              <label>ترتيب العرض
                <input type="number" value={categoryForm.sort_order}
                  onChange={(e) => setCategoryForm({ ...categoryForm, sort_order: e.target.value })} />
              </label>
              <label className="vyron-check">
                <input type="checkbox" checked={categoryForm.visible}
                  onChange={(e) => setCategoryForm({ ...categoryForm, visible: e.target.checked })} />
                إظهار القسم في المتجر
              </label>
              <div className="vyron-form-actions">
                <button className="vyron-admin-btn" disabled={saving || uploading}><Save size={15} />{saving ? 'جارٍ الحفظ...' : 'حفظ القسم'}</button>
                <button className="vyron-secondary-btn" type="button" onClick={() => setCategoryFormOpen(false)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* نموذج المنتج */}
      {productFormOpen && isStaff && (
        <div className="vyron-modal-backdrop" onClick={() => setProductFormOpen(false)}>
          <div className="vyron-modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editingProduct ? 'تعديل المنتج' : 'إضافة منتج جديد'}</h2>
            <form className="vyron-form" onSubmit={saveProduct}>
              <label>اسم المنتج
                <input value={productForm.name} required
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} />
              </label>
              <label>وصف المنتج
                <textarea value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} />
              </label>
              <label>القسم
                <select value={productForm.category_id}
                  onChange={(e) => setProductForm({ ...productForm, category_id: e.target.value })}>
                  <option value="">بدون قسم</option>
                  {allCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label>رابط صورة المنتج (اختياري)
                <input value={productForm.image_url}
                  onChange={(e) => setProductForm({ ...productForm, image_url: e.target.value })}
                  placeholder="https://..." />
              </label>
              {imagePicker(setProductForm, 'image_url', 'products', productForm.image_url)}
              <label className="vyron-check">
                <input type="checkbox" checked={productForm.ask_price}
                  onChange={(e) => setProductForm({ ...productForm, ask_price: e.target.checked })} />
                السعر عند الاستفسار
              </label>
              {!productForm.ask_price && (
                <>
                  <label>عملة سعر البيع
                    <select value={productForm.sale_currency || 'SYP'}
                      onChange={(e) => setProductForm({ ...productForm, sale_currency: e.target.value })}>
                      <option value="SYP">الليرة السورية</option>
                      <option value="USD">الدولار الأمريكي</option>
                    </select>
                  </label>
                  <label>سعر البيع {productForm.sale_currency === 'USD' ? 'بالدولار الأمريكي' : 'بالليرة السورية'}
                    <input type="number" min="0" step="0.01" value={productForm.price}
                      onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} />
                  </label>
                </>
              )}
              <label>تكلفة الشراء (للحسابات الداخلية — بالليرة السورية)
                <input type="number" min="0" step="0.01" value={productForm.purchase_price}
                  onChange={(e) => setProductForm({ ...productForm, purchase_price: e.target.value })} />
              </label>
              <label>التكلفة الإضافية
                <input type="number" min="0" step="0.01" value={productForm.extra_cost}
                  onChange={(e) => setProductForm({ ...productForm, extra_cost: e.target.value })} />
              </label>
              <div className="vyron-size-editor">
                <label>قالب المقاسات حسب نوع المنتج</label>
                {suggestedSizes.length > 0 ? (
                  <div className="vyron-size-chips">{suggestedSizes.map((size) => <button type="button" key={size} className={selectedFormSizes.includes(size) ? 'selected' : ''} onClick={() => toggleProductSize(size)}>{size}</button>)}</div>
                ) : <small>اختر قسماً مثل الملابس أو الأحذية لعرض قالب المقاسات المناسب، أو أدخل المقاسات يدوياً.</small>}
                <label>المقاسات المختارة أو المخصصة</label>
                <input value={productForm.sizes}
                  onChange={(e) => setProductForm({ ...productForm, sizes: e.target.value })}
                  placeholder="مثلاً: S, M, L أو 40, 41, 42" />
                <small>يمكنك الجمع بين المقاسات الجاهزة والمخصصة. المقاسات القديمة للمنتجات محفوظة كما هي.</small>
              </div>
              <label>الألوان (افصل بينها بفاصلة أو فاصلة عربية)
                <input value={productForm.colors}
                  onChange={(e) => setProductForm({ ...productForm, colors: e.target.value })}
                  placeholder="أسود, أبيض, رمادي" />
              </label>
              <label className="vyron-check">
                <input type="checkbox" checked={productForm.discount_active}
                  onChange={(e) => setProductForm({ ...productForm, discount_active: e.target.checked })} />
                تفعيل الخصم
              </label>
              {productForm.discount_active && (
                <>
                  <label>سعر الخصم {productForm.sale_currency === 'USD' ? 'بالدولار الأمريكي' : 'بالليرة السورية'}
                    <input type="number" min="0" step="0.01" value={productForm.discount_price}
                      onChange={(e) => setProductForm({ ...productForm, discount_price: e.target.value })} />
                  </label>
                  <label>تاريخ انتهاء الخصم (اختياري)
                    <input type="datetime-local" value={productForm.discount_end}
                      onChange={(e) => setProductForm({ ...productForm, discount_end: e.target.value })} />
                  </label>
                </>
              )}
              <label className="vyron-check">
                <input type="checkbox" checked={productForm.visible}
                  onChange={(e) => setProductForm({ ...productForm, visible: e.target.checked })} />
                إظهار المنتج في المتجر
              </label>
              <div className="vyron-form-actions">
                <button className="vyron-admin-btn" disabled={saving || uploading}><Save size={15} />{saving ? 'جارٍ الحفظ...' : 'حفظ المنتج'}</button>
                <button className="vyron-secondary-btn" type="button" onClick={() => setProductFormOpen(false)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* نموذج البنر */}
      {bannerFormOpen && isOwner && (
        <div className="vyron-modal-backdrop" onClick={() => setBannerFormOpen(false)}>
          <div className="vyron-modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editingBanner ? 'تعديل الإعلان' : 'إضافة إعلان جديد'}</h2>
            <form className="vyron-form" onSubmit={saveBanner}>
              <label>عنوان الإعلان
                <input value={bannerForm.title} required
                  onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })} />
              </label>
              <label>وصف الإعلان
                <textarea value={bannerForm.description}
                  onChange={(e) => setBannerForm({ ...bannerForm, description: e.target.value })} />
              </label>
              <label>رابط الصورة (اختياري)
                <input value={bannerForm.image_url}
                  onChange={(e) => setBannerForm({ ...bannerForm, image_url: e.target.value })}
                  placeholder="https://..." />
              </label>
              {imagePicker(setBannerForm, 'image_url', 'banners', bannerForm.image_url)}
              <label>نص الزر
                <input value={bannerForm.button_text}
                  onChange={(e) => setBannerForm({ ...bannerForm, button_text: e.target.value })}
                  placeholder="تسوق الآن" />
              </label>
              <label>وجهة الإعلان
                <select value={bannerForm.target_type}
                  onChange={(e) => setBannerForm({
                    ...bannerForm, target_type: e.target.value, target_id: ''
                  })}>
                  <option value="none">بدون وجهة</option>
                  <option value="category">قسم</option>
                  <option value="product">منتج</option>
                </select>
              </label>
              {bannerForm.target_type === 'category' && (
                <label>اختر القسم
                  <select value={bannerForm.target_id}
                    onChange={(e) => setBannerForm({ ...bannerForm, target_id: e.target.value })}>
                    <option value="">اختر القسم</option>
                    {allCategories.map((category) =>
                      <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                </label>
              )}
              {bannerForm.target_type === 'product' && (
                <label>اختر المنتج
                  <select value={bannerForm.target_id}
                    onChange={(e) => setBannerForm({ ...bannerForm, target_id: e.target.value })}>
                    <option value="">اختر المنتج</option>
                    {adminProducts.map((product) =>
                      <option key={product.id} value={product.id}>{product.name}</option>)}
                  </select>
                </label>
              )}
              <label>ترتيب العرض
                <input type="number" value={bannerForm.sort_order}
                  onChange={(e) => setBannerForm({ ...bannerForm, sort_order: e.target.value })} />
              </label>
              <label className="vyron-check">
                <input type="checkbox" checked={bannerForm.visible}
                  onChange={(e) => setBannerForm({ ...bannerForm, visible: e.target.checked })} />
                إظهار الإعلان في المتجر
              </label>
              <div className="vyron-form-actions">
                <button className="vyron-admin-btn" disabled={saving || uploading}><Save size={15} />{saving ? 'جارٍ الحفظ...' : 'حفظ الإعلان'}</button>
                <button className="vyron-secondary-btn" type="button" onClick={() => setBannerFormOpen(false)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* نموذج المورد */}
      {supplierFormOpen && isStaff && (
        <div className="vyron-modal-backdrop" onClick={() => setSupplierFormOpen(false)}>
          <div className="vyron-modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editingSupplier ? 'تعديل بيانات المورد' : 'إضافة مورد جديد'}</h2>
            <form className="vyron-form" onSubmit={saveSupplier}>
              <label>اسم المورد
                <input required value={supplierForm.name}
                  onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })} />
              </label>
              <label>رقم الهاتف
                <input required value={supplierForm.phone}
                  onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })} />
              </label>
              <label>المدينة / البلد
                <input value={supplierForm.city_country}
                  onChange={(e) => setSupplierForm({ ...supplierForm, city_country: e.target.value })} />
              </label>
              <label>أنواع المنتجات (افصل بينها بفاصلة)
                <input value={supplierForm.product_types}
                  onChange={(e) => setSupplierForm({ ...supplierForm, product_types: e.target.value })}
                  placeholder="ملابس، أحذية، عطور" />
              </label>
              <label>ملاحظات
                <textarea value={supplierForm.notes}
                  onChange={(e) => setSupplierForm({ ...supplierForm, notes: e.target.value })} />
              </label>
              <div className="vyron-form-actions">
                <button className="vyron-admin-btn" disabled={saving}><Save size={15} />{saving ? 'جارٍ الحفظ...' : 'حفظ المورد'}</button>
                <button className="vyron-secondary-btn" type="button" onClick={() => setSupplierFormOpen(false)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* نموذج المشتريات */}
      {purchaseFormOpen && isStaff && (
        <div className="vyron-modal-backdrop" onClick={() => setPurchaseFormOpen(false)}>
          <div className="vyron-modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editingPurchase ? 'تعديل عملية الشراء' : 'تسجيل عملية شراء'}</h2>
            <form className="vyron-form" onSubmit={savePurchase}>
              <label>المورد
                <select required value={purchaseForm.supplier_id}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, supplier_id: e.target.value })}>
                  <option value="">اختر المورد</option>
                  {suppliers.map((supplier) =>
                    <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
                </select>
              </label>
              <label>المنتج من منتجات المتجر
                <select required={!editingPurchase} disabled={!!editingPurchase} value={purchaseForm.product_id}
                  onChange={(e) => {
                    const product = adminProducts.find((item) => item.id === e.target.value);
                    setPurchaseForm({ ...purchaseForm, product_id: e.target.value, product_name: product?.name || '' });
                  }}>
                  <option value="">اختر المنتج</option>
                  {adminProducts.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
                </select>
                {editingPurchase && <small>هذه عملية شراء قديمة غير مرتبطة بالمخزون.</small>}
              </label>
              <label>الكمية
                <input required type="number" min="1" step="1" value={purchaseForm.quantity}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, quantity: e.target.value })} />
              </label>
              {!editingPurchase && <label>عملة الشراء
                <select value={purchaseForm.purchase_currency}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, purchase_currency: e.target.value })}>
                  <option value="USD">دولار أمريكي (USD)</option>
                  <option value="SYP">ليرة سورية (SYP)</option>
                </select>
              </label>}
              <label>سعر شراء القطعة ({purchaseForm.purchase_currency === 'USD' ? 'دولار' : 'ليرة سورية'})
                <input required type="number" min="0" step="0.01" value={purchaseForm.unit_purchase_price}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, unit_purchase_price: e.target.value })} />
              </label>
              <label>التكاليف الإضافية الإجمالية ({purchaseForm.purchase_currency === 'USD' ? 'دولار' : 'ليرة سورية'})
                <input type="number" min="0" step="0.01" value={purchaseForm.extra_cost_total}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, extra_cost_total: e.target.value })} />
              </label>
              {!editingPurchase && purchaseForm.purchase_currency === 'USD' && <label>سعر صرف الدولار وقت الشراء (ل.س)
                <input required type="number" min="0.0001" step="0.01" value={purchaseForm.exchange_rate}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, exchange_rate: e.target.value })}
                  placeholder={storeSettings.exchange_rate ? String(storeSettings.exchange_rate) : 'أدخل سعر الصرف'} />
                <small>السعر الافتراضي من إعدادات المتجر، ويُحفظ مع عملية الشراء كلقطة ثابتة.</small>
              </label>}
              <label>تاريخ الشراء
                <input required type="date" value={purchaseForm.purchased_at}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, purchased_at: e.target.value })} />
              </label>
              <label>ملاحظات
                <textarea value={purchaseForm.notes}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, notes: e.target.value })} />
              </label>
              <div className="vyron-form-actions">
                <button className="vyron-admin-btn" disabled={saving}><Save size={15} />{saving ? 'جارٍ الحفظ...' : 'حفظ عملية الشراء'}</button>
                <button className="vyron-secondary-btn" type="button" onClick={() => setPurchaseFormOpen(false)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
