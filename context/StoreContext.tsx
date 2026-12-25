"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";

import { Product, Order, Coupon, User, SiteConfig, BlogPost, PaymentAttempt, PaymentAttemptsSummary } from "../types";
import { api } from "../api/api";
import { useAuth } from "./AuthContext";

interface StoreContextType {
  products: Product[];
  orders: Order[];
  coupons: Coupon[];
  customers: User[];
  siteConfig: SiteConfig | null;
  blogs: BlogPost[];

  // Product Actions
  addProduct: (product: Product) => Promise<void>;

  // Blog Actions
  addBlog: (blogData: {
    title?: string;
    excerpt?: string;
    content?: string;
    image?: string;
    slug?: string;
  }) => Promise<void>;
  updateBlog: (id: string, blogData: {
    title?: string;
    excerpt?: string;
    content?: string;
    image?: string;
    slug?: string;
  }) => Promise<void>;
  deleteBlog: (id: string) => Promise<void>;

  updateProduct: (product: Product) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  validateCoupon: (code: string, cartTotal: number) => Promise<Coupon | null>;
  fetchCustomerOrders: () => Promise<void>;
  customerOrders: Order[];

  // Orders
  placeOrder: (order: Order) => Promise<void>;
  updateOrderStatus: (
    id: string,
    status: Order["status"],
    manualShipping?: { courierName?: string; trackingNumber?: string; trackingUrl?: string }
  ) => Promise<Order>;
  setItemSerialNumber: (orderId: string, itemId: string, serialNumber: string) => Promise<Order>;
  approveCancellation: (orderId: string, note?: string) => Promise<Order>;
  rejectCancellation: (orderId: string, reason?: string) => Promise<Order>;
  requestReview: (orderId: string) => Promise<void>;
  setCodCollected: (orderId: string, collected: boolean) => Promise<Order>;
  syncPayment: (orderId: string) => Promise<{ order: Order; paid: boolean; message: string }>;
  getPaymentAttempts: (orderId: string) => Promise<{ summary: PaymentAttemptsSummary; attempts: PaymentAttempt[] }>;
  retryRefund: (orderId: string) => Promise<{ order: Order; message: string }>;
  sendPaymentReminder: (orderId: string) => Promise<{ order: Order; sent: boolean; message: string }>;

  // Coupons
  addCoupon: (coupon: Coupon) => Promise<void>;
  updateCoupon: (coupon: Coupon) => Promise<void>;
  deleteCoupon: (id: string) => Promise<void>;

  // Customer
  blockCustomer: (id: string) => Promise<void>;
  forceLogoutCustomer: (id: string) => Promise<void>;

  // Site config
  updateSiteConfig: (config: SiteConfig) => Promise<void>;

  stats: {
    totalRevenue: number;
    totalOrders: number;
    totalProducts: number;
    lowStockCount: number;
  };

  loading: boolean;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export const StoreProvider = ({ children }: { children: ReactNode }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [validCoupon, setValidCoupon] = useState<Coupon | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customers, setCustomers] = useState<User[]>([]);
  const [siteConfig, setSiteConfig] = useState<SiteConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const { user, isAdmin } = useAuth();

  // Initial Load from API
  useEffect(() => {
    const fetchAll = async () => {
      try {
        setLoading(true);

        const token = typeof window !== 'undefined' ? localStorage.getItem("token") : null;
        const isAdminRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');

        const customerOrdersPromise = token
          ? api.get("/orders/mine", { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: { orders: [] } }))
          : Promise.resolve({ data: { orders: [] } });

        // Admin-only data (orders, coupons, users) is never consumed by the
        // storefront — skip it there so customer pages aren't blocked on it.
        const [productsRes, blogsRes, siteRes, customerOrdersRes, ordersRes, couponsRes, usersRes] = await Promise.all([
          // GET /products carries `public, max-age=60, stale-while-revalidate=300`
          // for the storefront, so the admin panel was reading the browser-cached
          // catalogue: an extra offer saved or removed in the Pricing & Offers
          // section came back looking unchanged for minutes after a reload (no
          // Remove button, empty form), which reads as "delete/edit does nothing".
          // Cache-bust the admin copy only; the storefront keeps its cache.
          // The storefront feed omits out-of-stock laptops (hidden until
          // restocked); the admin panel needs them to edit stock back up.
          api.get(isAdminRoute ? `/products?includeOutOfStock=1&_=${Date.now()}` : "/products").catch(() => ({ data: [] })),
          // In the admin panel, pull the draft-inclusive feed so unpublished
          // posts are editable; the storefront gets the cached public one.
          isAdminRoute && token
            ? api
                .get("/blogs/all", { headers: { Authorization: `Bearer ${token}` } })
                .catch(() => api.get("/blogs").catch(() => ({ data: [] })))
            : api.get("/blogs").catch(() => ({ data: [] })),
          // Same caching trap as /products above: the public route is served
          // stale from the browser cache for minutes, so a hero slide saved in
          // the Site Editor vanished on refresh, and saving again from that old
          // copy overwrote the new one. The admin route isn't cached.
          api.get(isAdminRoute ? `/admin/site-config?_=${Date.now()}` : "/site-config").catch(() => ({ data: null })),
          customerOrdersPromise,
          // Both /orders and /coupons are protect+admin on the backend, same
          // as /users just below — these two were missing the Authorization
          // header (the /users one already has it), so every admin session
          // has been silently 401ing into an empty list here and never
          // finding out (the .catch swallows it).
          isAdminRoute ? api.get("/orders", { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
          isAdminRoute ? api.get("/coupons", { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
          isAdminRoute ? api.get("/users", { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
        ]);

        setCustomerOrders(customerOrdersRes.data.orders || []);
        setProducts(productsRes.data);
        setBlogs(blogsRes.data);
        setOrders(ordersRes.data.orders || ordersRes.data);
        // Same _id-vs-id gap as the /users fix above: the backend returns
        // Mongoose docs (_id only), but the Coupon type declares `id` as
        // required and the admin Coupons page keys/deletes/updates by it —
        // unmapped, every coupon.id was undefined, so Delete called
        // DELETE /coupons/undefined.
        setCoupons((couponsRes.data || []).map((c: any) => ({ ...c, id: c._id })));
        // GET /users returns raw Mongoose docs (_id only) — the User type
        // declares `id` as required, but nothing ever populated it, so
        // customer.id was undefined everywhere this list is used. Block/
        // Unblock has silently been calling /users/undefined/block (a
        // Mongoose CastError -> 500) this whole time; Force Logout just
        // inherited the same bug by following that exact pattern.
        setCustomers((usersRes.data || []).map((u: any) => ({ ...u, id: u._id })));
        setSiteConfig(siteRes.data);

      } catch (err) {
        console.error("Failed to load data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
    // StoreProvider mounts once at the root layout, above /admin/login — so
    // this ran before login with no token, cached empty orders/coupons/users,
    // and never re-ran after a successful admin login (SPA nav via
    // router.push, no remount): the token AuthContext just saved was never
    // picked up, so the admin Orders page stayed empty until a hard refresh.
    // Re-running whenever auth state changes (login/logout/restore-on-reload)
    // fixes that at the source instead of every caller of login having to
    // remember to trigger a refetch.
  }, [user, isAdmin]);

  // ------------------------
  // PRODUCT ACTIONS
  // ------------------------
  // Product and blog writes are admin-only on the server, so they must send the
  // token. Without it these calls come back 401.
  const authHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem("token") : null;
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  // Local state only. The admin panel already persists the product itself via a
  // multipart request (images have to be uploaded as files), then calls these
  // with the saved document. Re-sending it here fired a second write that could
  // not succeed — the JSON body carries no file, so the server rejected it for a
  // missing image and the UI reported failure on a product that had saved fine.
  const addProduct = async (product: Product) => {
    setProducts((prev) => [product, ...prev]);
  };

  const updateProduct = async (product: Product) => {
    setProducts((prev) =>
      prev.map((p) => (p.productId === product.productId ? product : p))
    );
  };

  const deleteProduct = async (id: string) => {
    await api.delete(`/products/${id}`, { headers: authHeaders() });
    // The admin panel passes the Mongo _id, but this filtered on `p.id`, which
    // these documents don't have — so the row never disappeared even though the
    // server had deleted it. Match on any of the three identifiers the API
    // returns so the caller can pass whichever it holds.
    setProducts((prev) =>
      prev.filter((p: any) => p._id !== id && p.productId !== id && p.id !== id)
    );
  };

  // ------------------------
  // BLOG ACTIONS
  // ------------------------
  // In StoreContext
  const addBlog = async (blogData: any) => {
    const res = await api.post('/blogs', blogData, { headers: authHeaders() });
    setBlogs((prev) => [...prev, res.data]);
  };

  const updateBlog = async (
    id: string,
    blogData: {
      title?: string;
      excerpt?: string;
      content?: string;
      image?: string;
      slug?: string;
    }
  ) => {
    const res = await api.put(`/blogs/${id}`, blogData, { headers: authHeaders() });

    setBlogs((prev) =>
      prev.map((b) => (b._id === id ? res.data : b))
    );
  };


  const deleteBlog = async (id: string) => {
    await api.delete(`/blogs/${id}`, { headers: authHeaders() });
    setBlogs((prev) => prev.filter((b) => b._id !== id));
  };

  // ------------------------
  // ORDER ACTIONS
  // ------------------------
  const placeOrder = async (order: Order) => {
    const res = await api.post("/orders", order);
    setOrders((prev) => [res.data, ...prev]);
  };

  // No optimistic update here: moving to "Shipped" now books a real courier
  // shipment server-side and can fail (courier down, bad address, ...) — the
  // old optimistic set-then-fetch showed "Shipped" even when the backend
  // rejected the change, leaving the UI out of sync with what's actually true.
  // Callers see the failure via the rejected promise.
  const updateOrderStatus = async (
    orderId: string,
    status: Order["status"],
    manualShipping?: { courierName?: string; trackingNumber?: string; trackingUrl?: string }
  ) => {
    // PUT /orders/:id/status is protect+admin — was missing the header, so
    // every "Update Status" click on the admin order page 401'd.
    const body = manualShipping ? { status, manual: true, ...manualShipping } : { status };
    const res = await api.put(`/orders/${orderId}/status`, body, { headers: authHeaders() });
    const updated = res.data.order as Order;
    setOrders(prev => prev.map(o => (o.orderId === orderId ? updated : o)));
    return updated;
  };

  // Set during fulfillment/dispatch (admin orders page), not at checkout —
  // a real unit isn't picked for the order yet at order-creation time.
  // Overwrite protection is the caller's job (the admin UI requires an
  // explicit "Edit" action before resubmitting an already-assigned value);
  // this call itself will happily replace an existing value, same as
  // updateOrderStatus above does for order.status.
  const setItemSerialNumber = async (orderId: string, itemId: string, serialNumber: string) => {
    const res = await api.put(
      `/orders/${orderId}/items/${itemId}/serial-number`,
      { serialNumber },
      { headers: authHeaders() }
    );
    const updated = res.data.order as Order;
    setOrders(prev => prev.map(o => (o.orderId === orderId ? updated : o)));
    return updated;
  };

  // Same PUT /orders/:id/cancel route the customer's own cancellation
  // request uses — an admin call to it approves instead. No optimistic
  // update, same reasoning as updateOrderStatus above: this triggers a real
  // Razorpay refund server-side and can fail.
  const approveCancellation = async (orderId: string, note?: string) => {
    const res = await api.put(`/orders/${orderId}/cancel`, { note }, { headers: authHeaders() });
    const updated = res.data.order as Order;
    setOrders(prev => prev.map(o => (o.orderId === orderId ? updated : o)));
    return updated;
  };

  const rejectCancellation = async (orderId: string, reason?: string) => {
    const res = await api.put(`/orders/${orderId}/cancel/reject`, { reason }, { headers: authHeaders() });
    const updated = res.data.order as Order;
    setOrders(prev => prev.map(o => (o.orderId === orderId ? updated : o)));
    return updated;
  };

  const requestReview = async (orderId: string) => {
    await api.post(`/orders/${orderId}/request-review`, {}, { headers: authHeaders() });
  };

  const setCodCollected = async (orderId: string, collected: boolean) => {
    const res = await api.put(`/orders/${orderId}/cod-collected`, { collected }, { headers: authHeaders() });
    const updated = res.data.order as Order;
    setOrders(prev => prev.map(o => (o.orderId === orderId ? updated : o)));
    return updated;
  };

  // Asks Razorpay whether an order still unpaid here was actually paid
  // (backend marks it Paid if so).
  const syncPayment = async (orderId: string) => {
    const res = await api.post(`/orders/${orderId}/sync-payment`, {}, { headers: authHeaders() });
    const updated = res.data.order as Order;
    setOrders(prev => prev.map(o => (o.orderId === orderId ? updated : o)));
    return { order: updated, paid: !!res.data.paid, message: res.data.message as string };
  };

  // Razorpay's payment attempts for an order and why it's unpaid. Read-only:
  // never marks the order paid (that's syncPayment).
  const getPaymentAttempts = async (orderId: string) => {
    const res = await api.get(`/orders/${orderId}/payment-attempts`, { headers: authHeaders() });
    const summary = res.data.summary as PaymentAttemptsSummary;
    setOrders(prev => prev.map(o => (o.orderId === orderId ? { ...o, paymentAttempts: summary } : o)));
    return { summary, attempts: res.data.attempts as PaymentAttempt[] };
  };

  // Re-attempts a failed cancellation refund. Errors still carry the updated
  // order (refund.error set) so the caller can show Razorpay's reason.
  const retryRefund = async (orderId: string) => {
    const res = await api.post(`/orders/${orderId}/retry-refund`, {}, { headers: authHeaders() });
    const updated = res.data.order as Order;
    setOrders(prev => prev.map(o => (o.orderId === orderId ? updated : o)));
    return { order: updated, message: res.data.message as string };
  };

  // WhatsApps the customer a link to pay an abandoned order. If Razorpay
  // shows it was paid after all, the backend marks it paid instead.
  const sendPaymentReminder = async (orderId: string) => {
    const res = await api.post(`/orders/${orderId}/payment-reminder`, {}, { headers: authHeaders() });
    const updated = res.data.order as Order;
    setOrders(prev => prev.map(o => (o.orderId === orderId ? updated : o)));
    return { order: updated, sent: !!res.data.sent, message: res.data.message as string };
  };

  // ------------------------
  // COUPONS
  // ------------------------
  const validateCoupon = async (code: string, cartTotal: number) => {
    const res = await api.post("/coupons/validate", { code, cartTotal });
    return res.data;
  };

  const addCoupon = async (coupon: Coupon) => {
    const res = await api.post("/coupons", coupon, { headers: authHeaders() });
    setCoupons((prev) => [...prev, { ...res.data, id: res.data._id }]);
  };

  const updateCoupon = async (coupon: Coupon) => {
    const res = await api.put(`/coupons/${coupon.id}`, coupon, { headers: authHeaders() });
    setCoupons((prev) =>
      prev.map((c) => (c.id === coupon.id ? { ...res.data, id: res.data._id } : c))
    );
  };

  const deleteCoupon = async (id: string) => {
    await api.delete(`/coupons/${id}`, { headers: authHeaders() });
    setCoupons((prev) => prev.filter((c) => c.id !== id));
  };

  // ------------------------
  // CUSTOMERS
  // ------------------------
  // Both admin-only endpoints — api.put/post here previously sent no
  // Authorization header at all (unlike updateSiteConfig just below, which
  // does), so protect+admin on the backend would 401 these regardless of
  // who's calling. Matching updateSiteConfig's pattern instead of
  // propagating the same gap into the new force-logout call.
  const blockCustomer = async (id: string) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem("token") : null;
    const res = await api.put(`/users/${id}/block`, {}, {
      headers: { Authorization: `Bearer ${token}` },
    });
    // res.data is the raw backend doc (_id only, same as the initial /users
    // fetch) — replacing the customer with it unmapped is what broke the
    // very next block/unblock click (confirmed live: worked once, then
    // /users/undefined/block on the second click).
    setCustomers((prev) =>
      prev.map((c) => (c.id === id ? { ...res.data, id: res.data._id } : c))
    );
  };

  const forceLogoutCustomer = async (id: string) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem("token") : null;
    await api.post(`/users/${id}/force-logout`, {}, {
      headers: { Authorization: `Bearer ${token}` },
    });
  };

  // ------------------------
  // SITE CONFIG
  // ------------------------
  const updateSiteConfig = async (config: SiteConfig) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem("token") : null;
    // Throw, don't return: callers show "saved" when this resolves.
    if (!token) throw new Error("Not logged in");
    const res = await api.put("/admin/site-config", config, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    setSiteConfig(res.data);
  };

  const fetchCustomerOrders = async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem("token") : null;
    if (!token) return;

    const res = await api.get("/orders/mine", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    setCustomerOrders(res.data.orders || []);
  };

  // ------------------------
  // STATS
  // ------------------------
  const stats = {
    totalRevenue: orders.reduce((sum, o) => sum + o.total, 0),
    totalOrders: orders.length,
    totalProducts: products.length,
    lowStockCount: products.filter((p) => p.stock < 5).length,
  };

  return (
    <StoreContext.Provider
      value={{
        products,
        orders,
        coupons,
        customers,
        blogs,
        siteConfig,
        addProduct,
        updateProduct,
        deleteProduct,
        placeOrder,
        updateOrderStatus,
        setItemSerialNumber,
        approveCancellation,
        rejectCancellation,
        requestReview,
        setCodCollected,
        syncPayment,
        getPaymentAttempts,
        retryRefund,
        sendPaymentReminder,
        addCoupon,
        updateCoupon,
        validateCoupon,
        addBlog,
        updateBlog,
        deleteBlog,
        deleteCoupon,
        fetchCustomerOrders,
        blockCustomer,
        forceLogoutCustomer,
        updateSiteConfig,
        customerOrders,
        stats,
        loading,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
};