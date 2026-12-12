
const tg=window.Telegram?.WebApp; if(tg){tg.ready();tg.expand();}
let products=[],category='Все товары',cart={};const $=id=>document.getElementById(id);const money=n=>new Intl.NumberFormat('ru-RU').format(n)+' BYN';
const orderCats=['Наборы инструментов','Шуруповёрты и винтовёрты','Гайковёрты','УШМ (болгарки)','Пилы','Садовая техника','Краскопульты и пистолеты','Оснастка и аксессуары','Аккумуляторы и зарядные устройства','Прочее'];
fetch('/api/products').then(r=>r.json()).then(d=>{products=d;renderChips();renderProducts();});
function renderChips(){let cats=['Все товары',...orderCats.filter(c=>products.some(p=>p.category===c))];$('categoryChips').innerHTML=cats.map(c=>`<button class="chip ${c===category?'active':''}" data-cat="${c}">${c}</button>`).join('');document.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{category=b.dataset.cat;renderChips();renderProducts()})}
function renderProducts(){
let q=$('searchInput').value.trim().toLowerCase();
let list=products.filter(p=>
(category==='Все товары'||p.category===category)&&
(!q || ${p.name || ''} ${p.skuname || ''} ${p.sku |''}.toLowerCase().includes(q))
);
$('productCount').textContent=list.length+' позиций';
$('products').innerHTML=list.map(p=>`
<article class="card" data-product="${p.id}">
<div class="product-art">⚒</div>
<div class="card-content">
<div class="category">${p.category}</div>
<h3>${p.name}</h3>
<div class="sku">${p.sku||''}</div>
<div class="price-row">
<div class="price">${money(p.price)}</div>
<button class="add" data-add="${p.id}">+</button>
</div>
</div>
</article>
`).join('')||'<p class="note">Ничего не найдено.</p>';document.querySelectorAll('[data-product]').forEach(card=>{
card.onclick=()=>showProduct(+card.dataset.product);
});

document.querySelectorAll('[data-add]').forEach(b=>{
b.onclick=e=>{
e.stopPropagation();
add(+b.dataset.add);
};
});
}
function showProduct(id){
let p=products.find(x=>x.id===id);
if(!p)return;

$('modalTitle').textContent=p.name;

$('modalBody').innerHTML=`
<div class="product-detail">
<div class="product-art">⚒</div>
<div class="category">${p.category}</div>
<h3>${p.name}</h3>
<p><b>Артикул:</b> ${p.sku||'—'}</p>
<p><b>Комплектация:</b> ${p.set||'—'}</p>
<p><b>Характеристики:</b> ${p.specs||'—'}</p>
${p.description?`<p>${p.description}</p>`:''}
<div class="price">${money(p.price)}</div>
<button class="form" id="detailAdd">Добавить в корзину</button>
</div>
`;

$('modal').classList.remove('hidden');

$('detailAdd').onclick=()=>{
add(id);
$('modal').classList.add('hidden');
};
}
function add(id){cart[id]=(cart[id]||0)+1;updateCart();toast('Добавлено в корзину')};function updateCart(){let qty=Object.values(cart).reduce((a,b)=>a+b,0),total=products.filter(p=>cart[p.id]).reduce((a,p)=>a+p.price*cart[p.id],0);$('cartQty').textContent=qty;$('cartTotal').textContent=money(total);$('cartBar').classList.toggle('hidden',!qty)}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),1600)}
$('cartBar').onclick=showCart;$('closeModal').onclick=()=>$('modal').classList.add('hidden');$('modal').onclick=e=>{if(e.target===$('modal'))$('modal').classList.add('hidden')};
function showCart(){let rows=products.filter(p=>cart[p.id]);let total=rows.reduce((a,p)=>a+p.price*cart[p.id],0);$('modalTitle').textContent='Ваша корзина';$('modalBody').innerHTML=rows.length?rows.map(p=>`<div class="cart-item"><div><b>${p.name}</b><small>${p.sku} · ${money(p.price)} / шт.</small></div><div class="qty"><button data-dec="${p.id}">−</button><b>${cart[p.id]}</b><button data-inc="${p.id}">+</button></div></div>`).join('')+`<div class="sum"><span>Итого</span><span>${money(total)}</span></div><form class="form" id="orderForm"><input name="name" placeholder="Ваше имя" required><input name="phone" placeholder="Телефон для связи" type="tel" required><input name="city" placeholder="Город" required><input name="address" placeholder="Адрес доставки" required><textarea name="comment" placeholder="Комментарий к заказу (необязательно)"></textarea><p class="note">После отправки заказа менеджер свяжется с вами для подтверждения. Оплата и доставка согласовываются отдельно.</p><button type="submit">Оформить заказ · ${money(total)}</button></form>`:'<p class="note">Корзина пока пуста.</p>';$('modal').classList.remove('hidden');document.querySelectorAll('[data-dec]').forEach(b=>b.onclick=()=>{let id=+b.dataset.dec;cart[id]--;if(cart[id]<=0)delete cart[id];showCart();updateCart()});document.querySelectorAll('[data-inc]').forEach(b=>b.onclick=()=>{cart[+b.dataset.inc]++;showCart();updateCart()});let f=$('orderForm');if(f)f.onsubmit=submitOrder;}
async function submitOrder(e){e.preventDefault();let f=new FormData(e.target),items=products.filter(p=>cart[p.id]).map(p=>({id:p.id,quantity:cart[p.id]}));let payload={initData:tg?.initData||'',customer:{name:f.get('name'),phone:f.get('phone'),city:f.get('city'),address:f.get('address'),comment:f.get('comment')},items};let btn=e.target.querySelector('button');btn.disabled=true;btn.textContent='Отправляем…';try{let r=await fetch('/api/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});let d=await r.json();if(!r.ok)throw new Error(d.detail||'Не удалось отправить заказ');cart={};updateCart();$('modalTitle').textContent='Заказ принят';$('modalBody').innerHTML=`<p>Спасибо! Ваш заказ № <b>${d.order_id}</b> отправлен менеджеру Fengbao.</p><p class="note">Менеджер свяжется с вами для подтверждения.</p><button class="form" id="doneBtn">Вернуться в каталог</button>`;$('doneBtn').onclick=()=>$('modal').classList.add('hidden');}catch(err){toast(err.message);btn.disabled=false;btn.textContent='Повторить отправку';}}
$('searchToggle').onclick=()=>$('searchBox').classList.toggle('hidden');$('searchInput').oninput=renderProducts;$('clearSearch').onclick=()=>{$('searchInput').value='';renderProducts()};$('toCatalog').onclick=()=>$('products').scrollIntoView({behavior:'smooth'});
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));let t=b.dataset.tab;$('categoryChips').classList.toggle('hidden',t!=='catalog');$('products').classList.toggle('hidden',t!=='catalog');$('infoPanel').classList.toggle('hidden',t==='catalog');$('sectionTitle').textContent=({catalog:'Каталог товаров',sales:'Акции',delivery:'Доставка и оплата',contacts:'Связаться с нами'})[t];if(t==='sales')$('infoPanel').innerHTML='<b>Акции Fengbao</b><p>Скоро здесь появятся специальные предложения.</p>';if(t==='delivery')$('infoPanel').innerHTML='<b>Доставка по Беларуси</b><p>Условия, сроки и стоимость доставки уточняются менеджером при подтверждении заказа.</p><p>Способы оплаты согласовываются индивидуально.</p>';if(t==='contacts')$('infoPanel').innerHTML='<b>Связаться с нами</b><p>Оставьте заказ через корзину — менеджер свяжется с вами. Контактные данные магазина будут добавлены перед запуском.</p>';});
