import os, json, hmac, hashlib, time, secrets, html
from urllib.parse import parse_qsl
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
import httpx

BASE=Path(__file__).parent
BOT_TOKEN=os.getenv('BOT_TOKEN','').strip()
ADMIN_CHAT_ID=os.getenv('ADMIN_CHAT_ID','').strip()
WEBAPP_AUTH_MAX_AGE=int(os.getenv('WEBAPP_AUTH_MAX_AGE','86400'))
PRODUCTS=json.loads((BASE/'data/products.json').read_text(encoding='utf-8'))
BY_ID={p['id']:p for p in PRODUCTS}
app=FastAPI(title='Fengbao Belarus Web App')
app.mount('/static',StaticFiles(directory=BASE/'static'),name='static')
@app.get('/debug/group')
async def debug_group():
    if not BOT_TOKEN:
        return {'error': 'BOT_TOKEN is missing'}

    async with httpx.AsyncClient(timeout=20) as client:
        info = await client.get(
            f'https://api.telegram.org/bot{BOT_TOKEN}/getWebhookInfo'
        )
        webhook = info.json()

        if webhook.get('result', {}).get('url'):
            return {'error': 'У бота установлен webhook. Нужна отдельная настройка.'}

        response = await client.get(
            f'https://api.telegram.org/bot{BOT_TOKEN}/getUpdates'
        )
        data = response.json()

        if not data.get('ok'):
            return {'error': data}

        chats = []
        for update in data.get('result', []):
            message = update.get('message') or update.get('channel_post') or {}
            chat = message.get('chat', {})
            if chat.get('type') in ('group', 'supergroup'):
                chats.append({
                    'chat_id': chat.get('id'),
                    'title': chat.get('title'),
                    'type': chat.get('type')
                })

    return {'groups': chats, 'message': 'Если список пуст, отправьте новое сообщение в группу и обновите страницу.'}
@app.get('/')
def home(): return FileResponse(BASE/'static/index.html')
@app.get('/api/products')
def get_products(): return PRODUCTS
class Customer(BaseModel): name:str; phone:str; city:str; address:str; comment:str=''
class Item(BaseModel): id:int; quantity:int
class Order(BaseModel): initData:str=''; customer:Customer; items:list[Item]
def verify_init_data(init_data:str):
    if not BOT_TOKEN or not init_data: raise HTTPException(401,'Откройте магазин через Telegram, чтобы оформить заказ.')
    data=dict(parse_qsl(init_data,keep_blank_values=True)); received=data.pop('hash',None)
    if not received: raise HTTPException(401,'Не удалось проверить Telegram-профиль.')
    auth_date=int(data.get('auth_date','0'))
    if time.time()-auth_date>WEBAPP_AUTH_MAX_AGE: raise HTTPException(401,'Сессия устарела. Закройте магазин и откройте его снова.')
    check='\n'.join(f'{k}={v}' for k,v in sorted(data.items()))
    secret=hmac.new(b'WebAppData',BOT_TOKEN.encode(),hashlib.sha256).digest()
    expected=hmac.new(secret,check.encode(),hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected,received): raise HTTPException(401,'Проверка Telegram не пройдена.')
    try: return json.loads(data['user'])
    except Exception: raise HTTPException(401,'Не удалось прочитать профиль Telegram.')
@app.post('/api/order')
async def create_order(order:Order):
    user=verify_init_data(order.initData)
    if not ADMIN_CHAT_ID: raise HTTPException(503,'Магазин ещё не подключён к группе заказов.')
    if not order.items: raise HTTPException(400,'Корзина пуста.')
    lines=[]; total=0
    for item in order.items:
        if item.id not in BY_ID or item.quantity<1 or item.quantity>99: raise HTTPException(400,'Некорректный состав заказа.')
        p=BY_ID[item.id]; subtotal=p['price']*item.quantity; total+=subtotal
        lines.append(f"• {p['name']} ({p.get('sku','')}) × {item.quantity} — {subtotal} BYN")
    order_id=secrets.token_hex(3).upper()
    c=order.customer
    safe=lambda value: html.escape(str(value or '—'))
    text_msg=(f"🛒 <b>НОВЫЙ ЗАКАЗ FENGBAO № {order_id}</b>\n\n"+"\n".join(lines)+f"\n\n<b>Итого: {total} BYN</b>\n\n<b>Покупатель:</b> {safe(c.name)}\n<b>Телефон:</b> {safe(c.phone)}\n<b>Город:</b> {safe(c.city)}\n<b>Адрес:</b> {safe(c.address)}\n<b>Комментарий:</b> {safe(c.comment)}\n<b>Telegram:</b> @{safe(user.get('username','не указан'))} (ID {user.get('id')})")
    async with httpx.AsyncClient(timeout=20) as client:
        resp=await client.post(f'https://api.telegram.org/bot{BOT_TOKEN}/sendMessage',json={'chat_id':ADMIN_CHAT_ID,'text':text_msg,'parse_mode':'HTML'})
    if resp.status_code!=200 or not resp.json().get('ok'): raise HTTPException(502,'Не удалось передать заказ в группу. Попробуйте позже.')
    return {'ok':True,'order_id':order_id}
