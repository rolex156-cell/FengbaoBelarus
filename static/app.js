'use strict';

const tg = window.Telegram?.WebApp;

if (tg) {
  tg.ready();
  tg.expand();
}

const $ = id => document.getElementById(id);

let products = [];
let category = 'Все товары';
let cart = {};

const orderCats = [
  'Наборы инструментов',
  'Шуруповёрты и винтовёрты',
  'Гайковёрты',
  'УШМ (болгарки)',
  'Пилы',
  'Садовая техника',
  'Краскопульты и пистолеты',
  'Оснастка и аксессуары',
  'Аккумуляторы и зарядные устройства',
  'Прочее'
];

function money(value) {
  return new Intl.NumberFormat('ru-RU').format(Number(value) || 0) + ' BYN';
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

function toast(message) {
 $('toast').textContent = message;
 $('toast').classList.add('show');

 setTimeout(() => {
  $('toast').classList.remove('show');
    }, 2500);
}

// Фотографии товаров: соответствие артикула имени файла из static/images
const productImages = {
  "FB-21-13-4(108)": "FB-21-13-4(108).jpg",
  "FB-1321C-4(109N)": "FB-1321C-4(109N).jpg",
  "FBH-20-13C": "FBH-20-13C.jpg",
  "FB-280-4(201)": "FB-280-4(201).jpg",
  "FB-198-2(214)": "FB-198-2(214).jpg",
  "FB-1280-6(205N)": "FB-1280-6(205N).jpg",
  "FB-1588-6(213)": "FB-1588-6(213).jpg",
  "FB-1588-8(213)": "FB-1588-8(213).jpg",
  "FB-1580-40-4(208)": "FB-1580-40-4(208).jpg",
  "FB-2280-8(210)": "FB-2280-8(210).jpg",
  "FB-406-2(271)": "FB-406-2(271).jpg",
  "FB-5230B-6(403)": "FB-5230B-6(403).jpg",
  "FB-8355B-6(502)": "FB-8355B-6(502).jpg",
  "FB-150-6(511)": "FB-150-6(511).jpg",
  "FB-02-18-4(523)": "FB-02-18-4(523).jpg",
  "FB-8155-4(541)": "FB-8155-4(541).jpg",
  "FB-02-177-0(081)": "FB-02-177-0(081).jpg",
  "FB-805(044)": "FB-805(044).jpg",
  "FB-7x1B(742)": "FB-7x1B(742).jpg",
  "FB-7x1C(743)": "FB-7x1C(743).jpg",
  "FB-6x1(732)": "FB-6x1(732).jpg",
  "FB-4x1(706)": "FB-4x1(706).jpg",
  "FB-3x1-003(713)": "FB-3x1-003(713).jpg",
  "FB-3x1(719)": "FB-3x1(719).jpg",
  "FB-2x1-005(725)": "FB-2x1-005(725).jpg",
  "FB-2x1-004(724)": "FB-2x1-004(724).jpg",
  "FBH-166(950)": "FBH-166(950).jpg",
  "FB-BS": "FB-BS.jpg",
  "FB-ISS": "FB-ISS.jpg",
  "FB-B2": "FB-B2.jpg"
};

function productImage(p, detail = false) {
  const filename = productImages[p.sku];
  if (!filename) {
    return '<div class="product-art">⚒</div>';
  }

  const imageUrl = '/static/images/' + encodeURIComponent(filename);
  const imageStyle = detail
    ? 'width:100%;max-height:360px;object-fit:contain;display:block;background:#fff;border-radius:12px;margin-bottom:16px;'
    : 'width:100%;height:180px;object-fit:contain;display:block;background:#fff;border-radius:12px;';

  return `<img class="product-photo" src="${imageUrl}" alt="${escapeHTML(p.name)}" loading="lazy" style="${imageStyle}">`;
}

// Загрузка каталога

async function loadProducts() {
 try {
   const response = await fetch('/api/products');

     if (!response.ok) {
       throw new Error('Ошибка загрузки каталога');
     }

     const data = await response.json();

     if (!Array.isArray(data)) {
       throw new Error('Некорректные данные каталога');
     }

     products = data.filter(p =>
       p && p.price !== null &&
       p.price !== undefined &&
       Number(p.price) > 0
     );

     renderChips();
     renderProducts();
     updateCart();

    } catch (error) {
      console.error('Ошибка каталога:', error);

    $('productCount').textContent = '';
    $('products').innerHTML =
     '<p class="note">Не удалось загрузить каталог. Обновите страницу немного позже.</p>';
  }
}

// Категории

function renderChips() {
 const categories = [
   'Все товары',
   ...orderCats.filter(c =>
     products.some(p => p.category === c)
   )
 ];
    $('categoryChips').innerHTML = categories.map(c => `
      <button
        class="chip ${c === category ? 'active' : ''}"
        data-cat="${escapeHTML(c)}"
      >${escapeHTML(c)}</button>
    `).join('');
}

// Отображение товаров

function renderProducts() {
 const query = $('searchInput').value.trim().toLowerCase();

    const list = products.filter(p => {
     const matchesCategory =
      category === 'Все товары' || p.category === category;

     const searchableText = [
       p.name,
       p.sku,
       p.specs,
       p.set,
       p.description
     ].join(' ').toLowerCase();

      return matchesCategory && searchableText.includes(query);
    });

    $('productCount').textContent = list.length + ' позиций';

    if (!list.length) {
      $('products').innerHTML =
        '<p class="note">Ничего не найдено.</p>';
      return;
    }

    $('products').innerHTML = list.map(p => `
     <article class="card" data-product="${p.id}">
       ${productImage(p)}

      <div class="card-content">
       <div class="category">${escapeHTML(p.category)}</div>

       <h3>${escapeHTML(p.name)}</h3>

       <div class="sku">${escapeHTML(p.sku || '')}</div>
        <div class="price-row">
         <div class="price">${money(p.price)}</div>

           <button
            class="add"
            type="button"
            data-add="${p.id}"
           >+</button>
         </div>
        </div>
      </article>
    `).join('');
}

// Карточка товара

function showProduct(id) {
 const p = products.find(item => item.id === id);

    if (!p) return;

    $('modalTitle').textContent = p.name;

    $('modalBody').innerHTML = `
     <div class="product-detail">

       ${productImage(p, true)}

       <div class="category">
        ${escapeHTML(p.category)}
       </div>

       <h3>${escapeHTML(p.name)}</h3>

       <p>
        <b>Артикул:</b>
        ${escapeHTML(p.sku || '—')}
       </p>

       <p>
        <b>Комплектация:</b>
        ${escapeHTML(p.set || '—')}
       </p>

       <p>
        <b>Характеристики:</b>
        ${escapeHTML(p.specs || '—')}
       </p>
      ${p.description ? `
        <p>${escapeHTML(p.description)}</p>
      ` : ''}

      <div class="price">${money(p.price)}</div>

      <button class="form" id="detailAdd" type="button">
       Добавить в корзину
      </button>

      </div>
    `;

    $('modal').classList.remove('hidden');

    $('detailAdd').onclick = () => {
      add(p.id);
      $('modal').classList.add('hidden');
    };
}

// Корзина

function add(id) {
 cart[id] = (cart[id] || 0) + 1;

    updateCart();
    toast('Добавлено в корзину');
}

function updateCart() {
 const quantity = Object.values(cart).reduce(
   (sum, value) => sum + value,
   0
 );

    const total = products
     .filter(p => cart[p.id])
     .reduce((sum, p) => sum + p.price * cart[p.id], 0);

    $('cartQty').textContent = quantity;
    $('cartTotal').textContent = money(total);

    $('cartBar').classList.toggle('hidden', quantity === 0);
}

function showCart() {
const rows = products.filter(p => cart[p.id]);

const total = rows.reduce(
  (sum, p) => sum + p.price * cart[p.id],
  0
);

$('modalTitle').textContent = 'Ваша корзина';

if (!rows.length) {
  $('modalBody').innerHTML =
    '<p class="note">Корзина пока пуста.</p>';

} else {

 $('modalBody').innerHTML = `
  ${rows.map(p => `
    <div class="cart-item">

     <div>
      <b>${escapeHTML(p.name)}</b>

      <small>
       ${escapeHTML(p.sku || '')}
       · ${money(p.price)} / шт.
      </small>
     </div>

     <div class="qty">
      <button type="button" data-dec="${p.id}">−</button>

       <b>${cart[p.id]}</b>

      <button type="button" data-inc="${p.id}">+</button>
     </div>

    </div>
  `).join('')}

  <div class="sum">
   <span>Итого</span>
   <span>${money(total)}</span>
  </div>

  <form class="form" id="orderForm">

    <input
     name="name"
       placeholder="Ваше имя"
       required
      >

      <input
       name="phone"
       placeholder="Телефон для связи"
       type="tel"
       required
      >

      <input
       name="city"
       placeholder="Город"
       required
      >

      <input
       name="address"
       placeholder="Адрес доставки"
       required
      >

      <textarea
       name="comment"
       placeholder="Комментарий к заказу (необязательно)"
      ></textarea>

      <p class="note">
       После отправки заказа менеджер свяжется с вами
       для подтверждения.
       Оплата и доставка согласовываются отдельно.
      </p>

      <button type="submit">
       Оформить заказ · ${money(total)}
      </button>

      </form>
    `;
}

$('modal').classList.remove('hidden');

const form = $('orderForm');

if (form) {
  form.onsubmit = submitOrder;
    }
}

// Изменение количества в корзине

function changeQuantity(id, amount) {
 cart[id] = (cart[id] || 0) + amount;

    if (cart[id] <= 0) {
      delete cart[id];
    }

    showCart();
    updateCart();
}

// Оформление заказа

async function submitOrder(event) {
 event.preventDefault();

    const form = new FormData(event.target);

    const items = products
     .filter(p => cart[p.id])
     .map(p => ({
       id: p.id,
       quantity: cart[p.id]
     }));

    if (!items.length) {
      toast('Корзина пуста');
      return;
    }

    const payload = {
     initData: tg?.initData || '',

        customer: {
          name: form.get('name'),
          phone: form.get('phone'),
          city: form.get('city'),
          address: form.get('address'),
          comment: form.get('comment')
        },

      items
    };
const button = event.target.querySelector('button');

button.disabled = true;
button.textContent = 'Отправляем…';

try {
  const response = await fetch('/api/order', {
   method: 'POST',

  headers: {
    'Content-Type': 'application/json'
  },

   body: JSON.stringify(payload)
 });

 const result = await response.json();

 if (!response.ok) {
   throw new Error(
     result.detail || 'Не удалось отправить заказ'
   );
 }

 cart = {};

 updateCart();

 $('modalTitle').textContent = 'Заказ принят';

 $('modalBody').innerHTML = `
  <p>
    Спасибо! Ваш заказ №
    <b>${escapeHTML(result.order_id)}</b>
    отправлен менеджеру Fengbao.
  </p>

  <p class="note">
   Менеджер свяжется с вами для подтверждения.
  </p>

   <button class="form" id="doneBtn" type="button">
    Вернуться в каталог
   </button>
 `;

 $('doneBtn').onclick = () => {
          $('modal').classList.add('hidden');
        };

    } catch (error) {
      toast(error.message);

        button.disabled = false;
        button.textContent = 'Повторить отправку';
    }
}

// Навигация по магазину

function selectTab(button) {
 document.querySelectorAll('[data-tab]').forEach(item => {
   item.classList.toggle('active', item === button);
 });

    const tab = button.dataset.tab;

    $('categoryChips').classList.toggle(
      'hidden',
      tab !== 'catalog'
    );

    $('products').classList.toggle(
      'hidden',
      tab !== 'catalog'
    );

    $('infoPanel').classList.toggle(
      'hidden',
      tab === 'catalog'
    );

    const titles = {
      catalog: 'Каталог товаров',
      sales: 'Акции',
      delivery: 'Доставка и оплата',
      contacts: 'Связаться с нами'
    };

    $('sectionTitle').textContent = titles[tab];

    if (tab === 'sales') {
      $('infoPanel').innerHTML = `
        <b>Акции Fengbao</b>
        <p>Скоро здесь появятся специальные предложения.</p>
        `;
    }

    if (tab === 'delivery') {
      $('infoPanel').innerHTML = `
        <b>Доставка по Беларуси</b>
        <p>
          Условия, сроки и стоимость доставки уточняются
          менеджером при подтверждении заказа.
        </p>
        <p>
          Способы оплаты согласовываются индивидуально.
        </p>
      `;
    }

    if (tab === 'contacts') {
      $('infoPanel').innerHTML = `
        <b>Связаться с нами</b>
        <p>
          Телефон: <a href="tel:+375295657262">+375 29 565-72-62</a>
        </p>
        <p>Ежедневно с 9:00 до 23:00</p>
        <p>Напишите нам удобным способом:</p>
        <p>
          <a class="form" href="https://wa.me/375295657262" target="_blank" rel="noopener">WhatsApp</a>
        </p>
        <p>
          <a class="form" href="viber://chat?number=%2B375295657262">Viber</a>
        </p>
        <p>
          <a class="form" href="https://t.me/+375295657262" target="_blank" rel="noopener">Telegram</a>
        </p>
      `;
    }
}

// Обработчики событий

$('categoryChips').addEventListener('click', event => {
 const button = event.target.closest('[data-cat]');

    if (!button) return;

    category = button.dataset.cat;

  renderChips();
  renderProducts();
});

$('products').addEventListener('click', event => {
 const addButton = event.target.closest('[data-add]');

    if (addButton) {
      event.stopPropagation();
      add(Number(addButton.dataset.add));
      return;
 }

 const card = event.target.closest('[data-product]');

  if (card) {
    showProduct(Number(card.dataset.product));
  }
});

$('modalBody').addEventListener('click', event => {
 const decrease = event.target.closest('[data-dec]');
 const increase = event.target.closest('[data-inc]');

 if (decrease) {
   changeQuantity(Number(decrease.dataset.dec), -1);
 }

  if (increase) {
    changeQuantity(Number(increase.dataset.inc), 1);
  }
});

$('cartBar').onclick = showCart;

$('closeModal').onclick = () => {
  $('modal').classList.add('hidden');
};

$('modal').onclick = event => {
  if (event.target === $('modal')) {
    $('modal').classList.add('hidden');
  }
};

$('searchToggle').onclick = () => {
 $('searchBox').classList.toggle('hidden');

  if (!$('searchBox').classList.contains('hidden')) {
    $('searchInput').focus();
  }
};

$('searchInput').oninput = renderProducts;

$('clearSearch').onclick = () => {
  $('searchInput').value = '';
  renderProducts();
};
$('toCatalog').onclick = () => {
  $('products').scrollIntoView({
    behavior: 'smooth'
  });
};

document.querySelectorAll('[data-tab]').forEach(button => {
  button.onclick = () => selectTab(button);
});

// Запуск магазина

loadProducts();
