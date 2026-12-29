(() => {
"use strict";
const C = window.STORE_CONFIG;
const client = new Appwrite.Client().setEndpoint(C.endpoint).setProject(C.projectId);
const db = new Appwrite.TablesDB(client);
const functions = new Appwrite.Functions(client);
let products=[], cart=[], filter="الكل", busy=false;
const $=id=>document.getElementById(id);
const money=n=>`${Number(n||0).toFixed(2).replace(/\.00$/,"")} ر.س`;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(t){$("toast").textContent=t;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2600)}
function persist(){try{localStorage.setItem("dk_cart",JSON.stringify(cart.map(x=>({id:x.id,qty:x.qty}))))}catch{}}
function renderCart(){
 const count=cart.reduce((s,x)=>s+x.qty,0), total=cart.reduce((s,x)=>s+x.price*x.qty,0);
 $("cartCount").textContent=count;$("cartTotal").textContent=money(total);
 $("cartItems").innerHTML=cart.length?cart.map(x=>`<div class="cart-line"><div><b>${esc(x.name)}</b><br><small>${x.qty} × ${money(x.price)}</small></div><div><b>${money(x.price*x.qty)}</b><br><button data-remove="${esc(x.id)}">حذف</button></div></div>`).join(""):'<p class="empty">سلتك فارغة حالياً.</p>';
}
function renderProducts(list=products){
 $("productGrid").innerHTML=list.length?list.map(p=>`<article class="product-card"><div class="product-image">${p.image?`<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" onerror="this.style.display='none'">`:""}</div><div class="product-info"><span class="product-category">${esc(p.category)} ${p.weight?"· "+esc(p.weight):""}</span><h3>${esc(p.name)}</h3><p class="product-desc">${esc(p.description)}</p><div class="product-foot"><b class="price">${money(p.price)}</b><button class="add-btn" data-add="${esc(p.id)}">أضف للسلة +</button></div></div></article>`).join(""):'<p class="empty">لا توجد منتجات متاحة حالياً.</p>';
}
async function loadProducts(){
 try{
  const r=await db.listRows({databaseId:C.databaseId,tableId:C.productsTableId,queries:[Appwrite.Query.limit(100)]});
  products=(r.rows||[]).map(x=>({id:x.$id,name:x.name||"منتج",category:x.category||"أخرى",description:x.description||"",price:Number(x.price||0),weight:x.weight||"",image:x.imageUrl||"",stock:Number(x.stock??0)})).filter(x=>x.stock>0 && x.isAvailable!==false);
  let saved=[];try{saved=JSON.parse(localStorage.getItem("dk_cart")||"[]")}catch{}
  cart=saved.map(s=>{const p=products.find(x=>x.id===s.id);return p?{...p,qty:Math.min(Math.max(1,Number(s.qty)||1),p.stock)}:null}).filter(Boolean);
  renderCart();persist();renderProducts();
 }catch(e){console.error(e);$("productGrid").innerHTML='<p class="empty">تعذر تحميل المنتجات. تحقق من اتصال Appwrite وصلاحية قراءة جدول المنتجات.</p>'}
}
function add(id){const p=products.find(x=>x.id===id);if(!p)return;const x=cart.find(x=>x.id===id);if(x){if(x.qty>=p.stock)return toast("الكمية المتوفرة غير كافية");x.qty++}else cart.push({...p,qty:1});persist();renderCart();toast("تمت الإضافة إلى السلة")}
function closeCart(){$("cartDrawer").classList.remove("open");$("overlay").classList.remove("show")}
$("productGrid").addEventListener("click",e=>{const b=e.target.closest("[data-add]");if(b)add(b.dataset.add)});
$("cartItems").addEventListener("click",e=>{const b=e.target.closest("[data-remove]");if(b){cart=cart.filter(x=>x.id!==b.dataset.remove);persist();renderCart()}});
$("cartOpen").onclick=()=>{$("cartDrawer").classList.add("open");$("overlay").classList.add("show")};$("cartClose").onclick=closeCart;$("overlay").onclick=closeCart;
$("searchToggle").onclick=()=>$("searchBar").classList.toggle("show");
function search(){const q=$("searchInput").value.trim().toLowerCase();renderProducts(products.filter(p=>(filter==="الكل"||p.category===filter)&&`${p.name} ${p.category} ${p.description}`.toLowerCase().includes(q)))}
$("searchBtn").onclick=search;$("searchInput").addEventListener("keydown",e=>{if(e.key==="Enter")search()});
document.querySelectorAll(".filter").forEach(b=>b.onclick=()=>{filter=b.dataset.filter;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));search()});
document.querySelectorAll(".category").forEach(b=>b.onclick=()=>{filter=b.dataset.category;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x.dataset.filter===filter));document.querySelector("#products").scrollIntoView();search()});
$("checkoutBtn").onclick=()=>{if(!cart.length)return toast("السلة فارغة");$("modalTotal").textContent=money(cart.reduce((s,x)=>s+x.price*x.qty,0));$("checkoutModal").classList.add("show")};
$("checkoutClose").onclick=()=>$("checkoutModal").classList.remove("show");
$("checkoutModal").addEventListener("click",e=>{if(e.target===$("checkoutModal"))$("checkoutModal").classList.remove("show")});
$("checkoutForm").onsubmit=async e=>{
 e.preventDefault();if(busy||!cart.length)return;
 const name=$("custName").value.trim(),phone=$("custPhone").value.trim(),address=$("custAddress").value.trim();
 if(!name||!phone||!address)return toast("يرجى إكمال البيانات");
 busy=true;const btn=$("confirmOrderBtn");btn.disabled=true;btn.textContent="جارٍ تجهيز الطلب...";
 const total=cart.reduce((s,x)=>s+x.price*x.qty,0), ref="DK-"+Date.now();let savedId="";
 try{
  const execution = await functions.createExecution({
    functionId: "6b32edbd002aa0fbab15",
    body: JSON.stringify({
      customerName: name,
      phone: phone,
      address: address,
      items: cart.map(x => ({ productId: x.id, quantity: x.qty }))
    }),
    async: false
  });
  const resData = JSON.parse(execution.responseBody || "{}");
  if (!resData.success) throw new Error(resData.error || "تعذر حفظ الطلب");
  savedId = resData.orderId;
 }catch(err){
  console.error("Order save:",err);
  toast(err.message || "تعذر تسجيل الطلب؛ حاول مرة أخرى");
  btn.disabled=false; btn.textContent="تأكيد الطلب عبر واتساب"; busy=false;
  return;
 }
 const lines=cart.map(x=>`• ${x.name} × ${x.qty} = ${money(x.price*x.qty)}`).join("\n");
 const msg=`السلام عليكم، أود طلب المنتجات التالية من دلة الكيف السعودي:\nرقم الطلب: ${ref}${savedId?`\nمرجع النظام: ${savedId}`:""}\nالاسم: ${name}\nالجوال: ${phone}\nالعنوان: ${address}\n${lines}\nالإجمالي: ${money(total)}`;
 const url=`https://wa.me/${C.whatsappNumber}?text=${encodeURIComponent(msg)}`;
 const win=window.open(url,"_blank","noopener");if(!win)location.href=url;
 cart=[];persist();renderCart();$("checkoutForm").reset();$("checkoutModal").classList.remove("show");closeCart();btn.disabled=false;btn.textContent="تأكيد الطلب عبر واتساب";busy=false;
};
$("menuToggle").onclick=()=>$("mainNav").classList.toggle("open");
$("year").textContent=new Date().getFullYear();
renderCart();loadProducts();
})();
