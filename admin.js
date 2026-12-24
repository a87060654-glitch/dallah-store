(() => {
"use strict";
const C=window.STORE_CONFIG, client=new Appwrite.Client().setEndpoint(C.endpoint).setProject(C.projectId);
const account=new Appwrite.Account(client), db=new Appwrite.TablesDB(client), storage=new Appwrite.Storage(client);
const $=id=>document.getElementById(id);let cache=[],currentOrder=null;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function msg(t,ok=false){$("msg").textContent=t;$("msg").className="msg show "+(ok?"ok":"error");setTimeout(()=>$("msg").classList.remove("show"),3500)}
function setBusy(btn,text){btn.disabled=true;btn.dataset.old=btn.textContent;btn.textContent=text}
function clearBusy(btn){btn.disabled=false;btn.textContent=btn.dataset.old||"حفظ"}
async function upload(file){if(!file)return "";if(!file.type.startsWith("image/")||file.size>5*1024*1024)throw Error("اختر صورة لا تتجاوز 5 ميجابايت");const f=await storage.createFile(C.bucketId,Appwrite.ID.unique(),file);return storage.getFileView(C.bucketId,f.$id).toString()}
async function session(){try{await account.get();$("loginView").classList.add("hidden");$("adminView").classList.remove("hidden");$("logoutBtn").classList.remove("hidden");await loadProducts()}catch{$("loginView").classList.remove("hidden");$("adminView").classList.add("hidden");$("logoutBtn").classList.add("hidden")}}
$("loginBtn").onclick=async()=>{try{await account.createEmailPasswordSession($("email").value.trim(),$("password").value);await session()}catch(e){msg("تعذر تسجيل الدخول. تحقق من الحساب وكلمة المرور.")}};
$("logoutBtn").onclick=async()=>{try{await account.deleteSession("current")}catch{}await session()};
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));$("productsSection").classList.toggle("hidden",b.dataset.tab!=="products");$("ordersSection").classList.toggle("hidden",b.dataset.tab!=="orders");if(b.dataset.tab==="orders")loadOrders()});
function preview(input,target){$(input).onchange=()=>{const f=$(input).files[0];$(target).innerHTML=f?`<img class="preview" src="${URL.createObjectURL(f)}" alt="معاينة">`:""}}
$("productForm").elements.imageFile.onchange=()=>{const f=$("productForm").elements.imageFile.files[0];$("createPreview").innerHTML=f?`<img class="preview" src="${URL.createObjectURL(f)}" alt="معاينة">`:""};
$("editForm").elements.imageFile.onchange=()=>{const f=$("editForm").elements.imageFile.files[0];if(f)$("editPreview").innerHTML=`<img class="preview" src="${URL.createObjectURL(f)}" alt="معاينة">`};
$("productForm").onsubmit=async e=>{e.preventDefault();const form=e.target,btn=$("createBtn");setBusy(btn,"جارٍ الحفظ...");try{const d=new FormData(form),file=d.get("imageFile");const imageUrl=await upload(file);await db.createRow({databaseId:C.databaseId,tableId:C.productsTableId,rowId:Appwrite.ID.unique(),data:{name:d.get("name").trim(),category:d.get("category"),price:Number(d.get("price")),weight:d.get("weight").trim(),stock:Number(d.get("stock")),description:d.get("description").trim(),imageUrl,isAvailable:form.elements.isAvailable.checked}});form.reset();$("createPreview").innerHTML="";msg("تمت إضافة المنتج",true);await loadProducts()}catch(e){console.error(e);msg("تعذر إضافة المنتج: "+(e.message||"تحقق من إعدادات Appwrite"))}finally{clearBusy(btn)}};
async function loadProducts(){const body=$("productsBody");body.innerHTML="<tr><td colspan=7>جارٍ التحميل...</td></tr>";try{const r=await db.listRows({databaseId:C.databaseId,tableId:C.productsTableId,queries:[Appwrite.Query.limit(100)]});cache=r.rows||[];body.innerHTML=cache.length?cache.map(p=>`<tr><td>${p.imageUrl?`<img class="thumb" src="${esc(p.imageUrl)}" alt="">`:"—"}</td><td>${esc(p.name)}</td><td>${esc(p.category)}</td><td>${Number(p.price).toFixed(2)}</td><td>${Number(p.stock)}</td><td>${p.isAvailable?"متاح":"موقوف"}</td><td><div class="actions"><button class="small" data-edit="${esc(p.$id)}">تعديل</button><button class="small danger" data-delete="${esc(p.$id)}">حذف</button></div></td></tr>`).join(""):'<tr><td colspan=7>لا توجد منتجات</td></tr>'}catch(e){console.error(e);body.innerHTML='<tr><td colspan=7>تعذر تحميل المنتجات</td></tr>'}}
$("productsBody").addEventListener("click",e=>{const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]");if(edit)openEdit(edit.dataset.edit);if(del)removeProduct(del.dataset.delete)});
function openEdit(id){const p=cache.find(x=>x.$id===id);if(!p)return;const f=$("editForm");f.elements.id.value=p.$id;f.elements.oldImage.value=p.imageUrl||"";f.elements.name.value=p.name||"";f.elements.category.value=p.category||"القهوة";f.elements.price.value=p.price||0;f.elements.weight.value=p.weight||"";f.elements.stock.value=p.stock||0;f.elements.description.value=p.description||"";f.elements.isAvailable.checked=!!p.isAvailable;f.elements.imageFile.value="";$("editPreview").innerHTML=p.imageUrl?`<img class="preview" src="${esc(p.imageUrl)}" alt="الصورة الحالية">`:"";$("editModal").classList.add("show")}
async function removeProduct(id){if(!confirm("هل تريد حذف المنتج؟"))return;try{await db.deleteRow({databaseId:C.databaseId,tableId:C.productsTableId,rowId:id});msg("تم حذف المنتج",true);await loadProducts()}catch(e){msg("تعذر حذف المنتج")}}
$("editClose").onclick=()=>$("editModal").classList.remove("show");
$("editForm").onsubmit=async e=>{e.preventDefault();const f=e.target,b=$("editSave");setBusy(b,"جارٍ الحفظ...");try{const d=new FormData(f),imageUrl=await upload(d.get("imageFile"))||d.get("oldImage");await db.updateRow({databaseId:C.databaseId,tableId:C.productsTableId,rowId:d.get("id"),data:{name:d.get("name").trim(),category:d.get("category"),price:Number(d.get("price")),weight:d.get("weight").trim(),stock:Number(d.get("stock")),description:d.get("description").trim(),imageUrl,isAvailable:f.elements.isAvailable.checked}});$("editModal").classList.remove("show");msg("تم تحديث المنتج",true);await loadProducts()}catch(e){console.error(e);msg("تعذر تحديث المنتج: "+(e.message||""))}finally{clearBusy(b)}};
$("refreshOrders").onclick=loadOrders;
async function loadOrders(){const body=$("ordersBody");body.innerHTML="<tr><td colspan=6>جارٍ التحميل...</td></tr>";try{const r=await db.listRows({databaseId:C.databaseId,tableId:C.ordersTableId,queries:[Appwrite.Query.orderDesc("$createdAt"),Appwrite.Query.limit(100)]});body.innerHTML=r.rows.length?r.rows.map(o=>`<tr><td>${new Date(o.$createdAt).toLocaleString("ar-SA")}</td><td>${esc(o.customerName)}</td><td dir="ltr">${esc(o.phone)}</td><td>${Number(o.totalPrice).toFixed(2)} ر.س</td><td>${esc(o.status||"جديد")}</td><td><button class="small" data-order="${esc(o.$id)}">عرض</button></td></tr>`).join(""):'<tr><td colspan=6>لا توجد طلبات</td></tr>'}catch(e){console.error(e);body.innerHTML='<tr><td colspan=6>تعذر تحميل الطلبات</td></tr>'}}
$("ordersBody").addEventListener("click",e=>{const b=e.target.closest("[data-order]");if(b)viewOrder(b.dataset.order)});
async function viewOrder(id){currentOrder=id;$("orderInfo").textContent="جارٍ التحميل...";$("orderItems").innerHTML="";$("orderModal").classList.add("show");try{const o=await db.getRow({databaseId:C.databaseId,tableId:C.ordersTableId,rowId:id});$("orderInfo").innerHTML=`<p><b>الاسم:</b> ${esc(o.customerName)}</p><p><b>الجوال:</b> ${esc(o.phone)}</p><p><b>العنوان:</b> ${esc(o.address)}</p><p><b>الإجمالي:</b> ${Number(o.totalPrice).toFixed(2)} ر.س</p>`;$("orderStatus").value=o.status||"جديد";const r=await db.listRows({databaseId:C.databaseId,tableId:C.orderItemsTableId,queries:[Appwrite.Query.equal("orderId",id),Appwrite.Query.limit(100)]});$("orderItems").innerHTML=r.rows.length?r.rows.map(i=>`<tr><td>${esc(i.productName)}</td><td>${Number(i.quantity)}</td><td>${Number(i.price).toFixed(2)}</td><td>${Number(i.subtotal).toFixed(2)}</td></tr>`).join(""):'<tr><td colspan=4>لا توجد عناصر</td></tr>'}catch(e){console.error(e);$("orderInfo").textContent="تعذر تحميل التفاصيل؛ تحقق من صلاحيات قراءة جدول عناصر الطلب"}}
$("orderClose").onclick=()=>$("orderModal").classList.remove("show");
$("saveStatus").onclick=async()=>{if(!currentOrder)return;try{await db.updateRow({databaseId:C.databaseId,tableId:C.ordersTableId,rowId:currentOrder,data:{status:$("orderStatus").value}});msg("تم تحديث الحالة",true);$("orderModal").classList.remove("show");loadOrders()}catch(e){msg("تعذر تحديث حالة الطلب")}};
document.querySelectorAll(".modal").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)m.classList.remove("show")}));
// ===== إشعارات الطلبات الجديدة المباشرة =====
if ("Notification" in window && Notification.permission === "default") {
  Notification.requestPermission();
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
    osc.start();
    osc.stop(ctx.currentTime + 0.8);
  } catch (e) {}
}

function notifyNewOrder(order) {
  beep();
  const total = Number(order.totalPrice || 0).toFixed(2);
  const text = `🔔 طلب جديد من ${order.customerName || ""} - ${order.phone || ""} - الإجمالي ${total} ر.س`;
  msg(text, true);
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("طلب جديد - دلة الكيف", {
      body: `${order.customerName}\n${order.phone}\n${order.address}\nالإجمالي: ${total} ر.س`
    });
  }
  loadOrders();
}

try {
  client.subscribe(
    `tablesdb.${C.databaseId}.tables.${C.ordersTableId}.rows`,
    (response) => {
      const events = (response.events || []).join(" ");
      if (events.includes(".create")) {
        notifyNewOrder(response.payload);
      }
    }
  );
} catch (e) {
  console.warn("Realtime error:", e);
}

  session();
})();
