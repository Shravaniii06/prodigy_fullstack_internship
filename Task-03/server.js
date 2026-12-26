
const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3003;
const DB_FILE = path.join(__dirname, "store.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const initialProducts = [
  {
    id: 1,
    name: "Classic Everyday Sneakers",
    category: "Fashion",
    price: 1299,
    oldPrice: 1799,
    description: "Comfortable everyday sneakers with a clean minimal design.",
    image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=700",
    stock: 20,
    rating: 4.5
  },
  {
    id: 2,
    name: "Minimal Ceramic Coffee Mug",
    category: "Home",
    price: 349,
    oldPrice: 499,
    description: "A beautiful ceramic mug for your coffee and tea moments.",
    image: "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=700",
    stock: 30,
    rating: 4.7
  },
  {
    id: 3,
    name: "Wireless Headphones",
    category: "Electronics",
    price: 1899,
    oldPrice: 2499,
    description: "Wireless headphones with a comfortable fit and rich sound.",
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700",
    stock: 15,
    rating: 4.6
  },
  {
    id: 4,
    name: "Daily Skincare Set",
    category: "Beauty",
    price: 799,
    oldPrice: 1099,
    description: "A simple skincare set for your everyday self-care routine.",
    image: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=700",
    stock: 18,
    rating: 4.4
  },
  {
    id: 5,
    name: "Classic Wrist Watch",
    category: "Fashion",
    price: 1499,
    oldPrice: 1999,
    description: "A timeless watch that complements your everyday style.",
    image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=700",
    stock: 12,
    rating: 4.8
  },
  {
    id: 6,
    name: "Soft Cushion Cover",
    category: "Home",
    price: 299,
    oldPrice: 399,
    description: "Soft and stylish cushion cover for your living space.",
    image: "https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?w=700",
    stock: 25,
    rating: 4.3
  },
  {
    id: 7,
    name: "Smart Fitness Band",
    category: "Electronics",
    price: 999,
    oldPrice: 1499,
    description: "Track your daily activity and stay on top of your goals.",
    image: "https://images.unsplash.com/photo-1557935728-e6d1eaabe558?w=700",
    stock: 14,
    rating: 4.2
  },
  {
    id: 8,
    name: "Luxury Body Lotion",
    category: "Beauty",
    price: 449,
    oldPrice: 599,
    description: "A moisturizing body lotion for a soft, fresh feel.",
    image: "https://images.unsplash.com/photo-1601049541289-9b1b7bbbfe19?w=700",
    stock: 22,
    rating: 4.5
  }
];

if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify({
    products: initialProducts,
    orders: [],
    reviews: []
  }, null, 2));
}

function readDB() {
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// Get products with optional search, category and sorting
app.get("/api/products", (req, res) => {
  const db = readDB();
  let products = db.products;

  const search = (req.query.search || "").toLowerCase();
  const category = req.query.category || "";
  const sort = req.query.sort || "";

  if (search) {
    products = products.filter(p =>
      (p.name + " " + p.description + " " + p.category)
        .toLowerCase().includes(search)
    );
  }

  if (category && category !== "All") {
    products = products.filter(p => p.category === category);
  }

  if (sort === "low") products.sort((a, b) => a.price - b.price);
  if (sort === "high") products.sort((a, b) => b.price - a.price);
  if (sort === "name") products.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "rating") products.sort((a, b) => b.rating - a.rating);

  res.json(products);
});

// Get a single product
app.get("/api/products/:id", (req, res) => {
  const db = readDB();
  const product = db.products.find(p => p.id === Number(req.params.id));

  if (!product) {
    return res.status(404).json({ message: "Product not found." });
  }

  res.json(product);
});

// Get reviews
app.get("/api/products/:id/reviews", (req, res) => {
  const db = readDB();
  const reviews = db.reviews.filter(
    r => r.productId === Number(req.params.id)
  );

  res.json(reviews);
});

// Add review
app.post("/api/products/:id/reviews", (req, res) => {
  const { name, rating, comment } = req.body;
  const db = readDB();
  const productId = Number(req.params.id);

  const product = db.products.find(p => p.id === productId);

  if (!product) {
    return res.status(404).json({ message: "Product not found." });
  }

  if (!name || !comment || !Number.isInteger(Number(rating)) ||
      Number(rating) < 1 || Number(rating) > 5) {
    return res.status(400).json({
      message: "Enter your name, a comment and a rating from 1 to 5."
    });
  }

  const review = {
    id: Date.now().toString(),
    productId,
    name: name.trim(),
    rating: Number(rating),
    comment: comment.trim(),
    date: new Date().toISOString()
  };

  db.reviews.push(review);

  const productReviews = db.reviews.filter(r => r.productId === productId);
  product.rating = Number((
    productReviews.reduce((sum, r) => sum + r.rating, 0) /
    productReviews.length
  ).toFixed(1));

  saveDB(db);

  res.status(201).json({
    message: "Review submitted successfully!",
    review
  });
});

// Place order
app.post("/api/orders", (req, res) => {
  const { customer, items } = req.body;

  if (!customer || !customer.name || !customer.email ||
      !customer.phone || !customer.address || !Array.isArray(items) ||
      items.length === 0) {
    return res.status(400).json({
      message: "Please complete your details and cart."
    });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
    return res.status(400).json({ message: "Enter a valid email." });
  }

  if (!/^[0-9+\-\s]{7,15}$/.test(customer.phone)) {
    return res.status(400).json({ message: "Enter a valid phone number." });
  }

  const db = readDB();
  const orderItems = [];
  let total = 0;

  for (const item of items) {
    const product = db.products.find(p => p.id === Number(item.id));
    const quantity = Number(item.quantity);

    if (!product || !Number.isInteger(quantity) ||
        quantity < 1 || quantity > product.stock) {
      return res.status(400).json({
        message: "One or more products are unavailable or out of stock."
      });
    }

    orderItems.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      quantity
    });

    total += product.price * quantity;
  }

  // Reduce stock only after validating all cart items.
  for (const item of orderItems) {
    const product = db.products.find(p => p.id === item.productId);
    product.stock -= item.quantity;
  }

  const order = {
    id: "ORD-" + Date.now(),
    customer: {
      name: customer.name.trim(),
      email: customer.email.trim().toLowerCase(),
      phone: customer.phone.trim(),
      address: customer.address.trim()
    },
    items: orderItems,
    total,
    status: "Confirmed",
    paymentMethod: "Cash on Delivery",
    date: new Date().toISOString()
  };

  db.orders.push(order);
  saveDB(db);

  res.status(201).json({
    message: "Your order has been placed!",
    order
  });
});

// Order history by customer email
app.get("/api/orders", (req, res) => {
  const email = (req.query.email || "").trim().toLowerCase();

  if (!email) {
    return res.status(400).json({ message: "Email is required." });
  }

  const db = readDB();
  const orders = db.orders.filter(o => o.customer.email === email);

  res.json(orders);
});

app.listen(PORT, () => {
  console.log(`Task-03 running at http://localhost:${PORT}`);
});
