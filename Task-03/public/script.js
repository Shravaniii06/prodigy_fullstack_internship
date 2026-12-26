
const productGrid = document.getElementById("productGrid");
const cartOverlay = document.getElementById("cartOverlay");
const cartItems = document.getElementById("cartItems");

let products = [];
let cart = JSON.parse(localStorage.getItem("bloomCart") || "[]");
let selectedCategory = "All";
let selectedProductId = null;

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function money(amount) {
  return "₹" + Number(amount).toLocaleString("en-IN");
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Something went wrong.");
  }

  return result;
}

// Product loading and filters
async function loadProducts() {
  const search = document.getElementById("searchInput").value.trim();
  const sort = document.getElementById("sortSelect").value;

  const params = new URLSearchParams({
    search,
    category: selectedCategory,
    sort
  });

  try {
    products = await api(`/api/products?${params}`);
    renderProducts();
  } catch (error) {
    productGrid.textContent = error.message;
  }
}

function renderProducts() {
  productGrid.innerHTML = "";

  document.getElementById("productEmpty")
    .classList.toggle("hidden", products.length > 0);

  products.forEach(product => {
    const card = document.createElement("article");
    card.className = "product-card";

    const outOfStock = product.stock <= 0;

    card.innerHTML = `
      <div class="product-image-wrap">
        <img class="product-image"
          src="${escapeHTML(product.image)}"
          alt="${escapeHTML(product.name)}"
          loading="lazy">
      </div>

      <div class="product-info">
        <p class="product-category">${escapeHTML(product.category)}</p>
        <h3>${escapeHTML(product.name)}</h3>
        <p class="product-description">${escapeHTML(product.description)}</p>
        <p class="rating">★ ${Number(product.rating).toFixed(1)} / 5</p>

        <div class="price-row">
          <span class="price">${money(product.price)}</span>
          <span class="old-price">${money(product.oldPrice)}</span>
        </div>

        <button class="add-cart" data-add="${product.id}"
          ${outOfStock ? "disabled" : ""}>
          ${outOfStock ? "Out of Stock" : "Add to Cart"}
        </button>

        <button class="add-cart details-button"
          data-details="${product.id}">
          View Details & Reviews
        </button>
      </div>
    `;

    productGrid.appendChild(card);
  });
}

// Category selection
document.getElementById("categories")
  .addEventListener("click", event => {
    const button = event.target.closest("[data-category]");
    if (!button) return;

    selectedCategory = button.dataset.category;

    document.querySelectorAll(".category").forEach(btn => {
      btn.classList.toggle("active", btn === button);
    });

    loadProducts();
  });

// Search and sorting
document.getElementById("searchInput")
  .addEventListener("input", loadProducts);

document.getElementById("sortSelect")
  .addEventListener("change", loadProducts);

// Add to cart
productGrid.addEventListener("click", event => {
  const addButton = event.target.closest("[data-add]");
  const detailsButton = event.target.closest("[data-details]");

  if (addButton) {
    const id = Number(addButton.dataset.add);
    addToCart(id);
  }

  if (detailsButton) {
    openProductDetails(Number(detailsButton.dataset.details));
  }
});

function saveCart() {
  localStorage.setItem("bloomCart", JSON.stringify(cart));
  updateCart();
}

function addToCart(id) {
  const product = products.find(p => p.id === id);

  if (!product || product.stock <= 0) return;

  const existing = cart.find(item => item.id === id);

  if (existing) {
    if (existing.quantity >= product.stock) {
      alert("You have reached the available stock limit.");
      return;
    }
    existing.quantity++;
  } else {
    cart.push({ id, quantity: 1 });
  }

  saveCart();
  alert("Added to your cart!");
}

function updateCart() {
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);

  document.getElementById("cartCount").textContent = count;

  cartItems.innerHTML = "";

  if (!cart.length) {
    cartItems.innerHTML =
      '<div class="empty"><h3>Your cart is empty ♡</h3><p>Find something lovely to add.</p></div>';
  }

  let total = 0;

  cart.forEach(item => {
    const product = products.find(p => p.id === item.id);
    if (!product) return;

    total += product.price * item.quantity;

    const div = document.createElement("div");
    div.className = "cart-item";

    div.innerHTML = `
      <img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}">

      <div class="cart-item-info">
        <h4>${escapeHTML(product.name)}</h4>
        <p>${money(product.price)}</p>

        <div class="quantity-control">
          <button data-minus="${product.id}">−</button>
          <span>${item.quantity}</span>
          <button data-plus="${product.id}">+</button>
        </div>

        <button class="remove-item" data-remove="${product.id}">
          Remove item
        </button>
      </div>
    `;

    cartItems.appendChild(div);
  });

  document.getElementById("cartTotal").textContent = money(total);
  document.getElementById("checkoutTotal").textContent = money(total);

  document.getElementById("checkoutButton").disabled = cart.length === 0;
}

// Cart quantity and remove buttons
cartItems.addEventListener("click", event => {
  const minus = event.target.closest("[data-minus]");
  const plus = event.target.closest("[data-plus]");
  const remove = event.target.closest("[data-remove]");

  if (minus) {
    const item = cart.find(i => i.id === Number(minus.dataset.minus));
    if (item) {
      item.quantity--;
      if (item.quantity <= 0) {
        cart = cart.filter(i => i.id !== item.id);
      }
    }
  }

  if (plus) {
    const item = cart.find(i => i.id === Number(plus.dataset.plus));
    const product = products.find(p => p.id === Number(plus.dataset.plus));

    if (item && product) {
      if (item.quantity < product.stock) {
        item.quantity++;
      } else {
        alert("Maximum available stock reached.");
      }
    }
  }

  if (remove) {
    cart = cart.filter(i => i.id !== Number(remove.dataset.remove));
  }

  saveCart();
});

// Open and close cart
document.getElementById("cartButton").addEventListener("click", () => {
  cartOverlay.classList.remove("hidden");
});

document.getElementById("closeCart").addEventListener("click", () => {
  cartOverlay.classList.add("hidden");
});

cartOverlay.addEventListener("click", event => {
  if (event.target === cartOverlay) {
    cartOverlay.classList.add("hidden");
  }
});

// Checkout
document.getElementById("checkoutButton").addEventListener("click", () => {
  if (!cart.length) return;

  cartOverlay.classList.add("hidden");
  document.getElementById("checkoutTotal").textContent =
    document.getElementById("cartTotal").textContent;

  document.getElementById("checkoutModal").classList.remove("hidden");
});

document.getElementById("closeCheckout").addEventListener("click", () => {
  document.getElementById("checkoutModal").classList.add("hidden");
});

document.getElementById("checkoutForm").addEventListener("submit", async event => {
  event.preventDefault();

  const button = document.getElementById("placeOrderButton");
  const message = document.getElementById("checkoutMessage");

  const customer = {
    name: document.getElementById("customerName").value.trim(),
    email: document.getElementById("customerEmail").value.trim(),
    phone: document.getElementById("customerPhone").value.trim(),
    address: document.getElementById("customerAddress").value.trim()
  };

  button.disabled = true;
  button.textContent = "Placing order...";

  try {
    const result = await api("/api/orders", {
      method: "POST",
      body: JSON.stringify({ customer, items: cart })
    });

    cart = [];
    saveCart();

    document.getElementById("checkoutModal").classList.add("hidden");
    document.getElementById("checkoutForm").reset();

    document.getElementById("orderNumber").textContent =
      result.order.id;

    document.getElementById("successModal").classList.remove("hidden");

    await loadProducts();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Place My Order →";
  }
});

// Success modal
document.getElementById("continueShopping").addEventListener("click", () => {
  document.getElementById("successModal").classList.add("hidden");
  document.getElementById("shop").scrollIntoView({ behavior: "smooth" });
});

// Product details and reviews
async function openProductDetails(id) {
  selectedProductId = id;

  try {
    const [product, reviews] = await Promise.all([
      api(`/api/products/${id}`),
      api(`/api/products/${id}/reviews`)
    ]);

    const details = document.getElementById("productDetails");

    details.innerHTML = `
      <p class="eyebrow">${escapeHTML(product.category)}</p>
      <h2>${escapeHTML(product.name)}</h2>

      <img class="detail-image"
        src="${escapeHTML(product.image)}"
        alt="${escapeHTML(product.name)}">

      <p class="detail-description">${escapeHTML(product.description)}</p>
      <p class="rating">★ ${Number(product.rating).toFixed(1)} / 5</p>
      <h3>${money(product.price)}</h3>
      <p class="detail-description">${product.stock} items available</p>

      <div class="reviews-list">
        <h3>Customer Reviews (${reviews.length})</h3>

        <div id="reviewsContainer">
          ${reviews.length ? reviews.map(r => `
            <div class="review">
              <strong>${escapeHTML(r.name)}</strong>
              <span class="rating">${"★".repeat(r.rating)}</span>
              <p>${escapeHTML(r.comment)}</p>
            </div>
          `).join("") : "<p>No reviews yet. Be the first!</p>"}
        </div>
      </div>

      <form id="reviewForm" class="review-form">
        <h3>Write a Review</h3>
        <input id="reviewName" required placeholder="Your name">
        <select id="reviewRating" required>
          <option value="5">★★★★★ - Excellent</option>
          <option value="4">★★★★ - Very Good</option>
          <option value="3">★★★ - Good</option>
          <option value="2">★★ - Fair</option>
          <option value="1">★ - Poor</option>
        </select>
        <textarea id="reviewComment" required
          placeholder="Share your experience..."></textarea>
        <button class="primary-button">Submit Review</button>
        <p id="reviewMessage" class="message"></p>
      </form>
    `;

    document.getElementById("productModal").classList.remove("hidden");

    document.getElementById("reviewForm").addEventListener("submit", submitReview);
  } catch (error) {
    alert(error.message);
  }
}

async function submitReview(event) {
  event.preventDefault();

  const message = document.getElementById("reviewMessage");

  try {
    await api(`/api/products/${selectedProductId}/reviews`, {
      method: "POST",
      body: JSON.stringify({
        name: document.getElementById("reviewName").value.trim(),
        rating: Number(document.getElementById("reviewRating").value),
        comment: document.getElementById("reviewComment").value.trim()
      })
    });

    await openProductDetails(selectedProductId);
    await loadProducts();
  } catch (error) {
    message.textContent = error.message;
  }
}

document.getElementById("closeProduct").addEventListener("click", () => {
  document.getElementById("productModal").classList.add("hidden");
});

// Order history
document.getElementById("orderLookupForm")
  .addEventListener("submit", async event => {
    event.preventDefault();

    const email = document.getElementById("orderEmail").value.trim();
    const container = document.getElementById("orderHistory");

    container.textContent = "Loading orders...";

    try {
      const orders = await api(
        `/api/orders?email=${encodeURIComponent(email)}`
      );

      container.innerHTML = "";

      if (!orders.length) {
        container.textContent = "No orders found for this email.";
        return;
      }

      orders.forEach(order => {
        const card = document.createElement("div");
        card.className = "order-card";

        const itemsText = order.items.map(item =>
          `${item.name} × ${item.quantity}`
        ).join(", ");

        card.innerHTML = `
          <h3>${escapeHTML(order.id)}</h3>
          <p><strong>Date:</strong> ${new Date(order.date).toLocaleString("en-IN")}</p>
          <p><strong>Items:</strong> ${escapeHTML(itemsText)}</p>
          <p><strong>Total:</strong> ${money(order.total)}</p>
          <p><strong>Status:</strong> ${escapeHTML(order.status)}</p>
          <p><strong>Payment:</strong> ${escapeHTML(order.paymentMethod)}</p>
        `;

        container.appendChild(card);
      });
    } catch (error) {
      container.textContent = error.message;
    }
  });

// Initial load
loadProducts();
updateCart();
