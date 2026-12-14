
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
<div class="product-art">⚒</div>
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
Оставьте заказ через корзину —
менеджер свяжется с вами.
</p>
<p>Контактные данные магазина будут добавлены перед запуском.</p>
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
