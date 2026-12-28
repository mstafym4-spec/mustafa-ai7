// إعدادات الربط: لا تضع مفاتيح API السرية هنا.
const SUPABASE_URL = "";       // ضع رابط مشروع Supabase
const SUPABASE_ANON_KEY = "";  // مفتاح anon/public فقط
const GENERATE_API_URL = "";   // عنوان الخادم الآمن الخاص بتوليد الصور

const $ = (id) => document.getElementById(id);
let selectedCategory = "بوستر مخصص";
let uploadedFile = null;
let generatedUrl = null;
let supabaseClient = null;

if (window.supabase && SUPABASE_URL && SUPABASE_ANON_KEY) {
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

document.querySelectorAll(".category").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".category").forEach(x => x.classList.remove("active"));
    button.classList.add("active");
    selectedCategory = button.dataset.category;
  });
});

$("imageInput").addEventListener("change", event => {
  uploadedFile = event.target.files?.[0] || null;
  if (!uploadedFile) return;
  if (!uploadedFile.type.startsWith("image/")) {
    $("status").textContent = "الملف المختار ليس صورة.";
    return;
  }
  $("sourceImage").src = URL.createObjectURL(uploadedFile);
  $("imagePreview").classList.remove("hidden");
  $("status").textContent = "تم اختيار الصورة.";
});
$("removeImage").addEventListener("click", () => {
  uploadedFile = null;
  $("imageInput").value = "";
  $("imagePreview").classList.add("hidden");
});

$("accountBtn").addEventListener("click", () => $("authDialog").showModal());
$("signInBtn").addEventListener("click", () => auth("signin"));
$("signUpBtn").addEventListener("click", () => auth("signup"));

async function auth(mode) {
  if (!supabaseClient) {
    $("authStatus").textContent = "الحسابات غير مفعّلة بعد. أضف إعدادات Supabase في app.js.";
    return;
  }
  const email = $("email").value.trim();
  const password = $("password").value;
  if (!email || password.length < 8) {
    $("authStatus").textContent = "أدخل بريداً صحيحاً وكلمة مرور من 8 أحرف على الأقل.";
    return;
  }
  $("authStatus").textContent = "جارٍ الاتصال...";
  const result = mode === "signup"
    ? await supabaseClient.auth.signUp({email, password})
    : await supabaseClient.auth.signInWithPassword({email, password});
  $("authStatus").textContent = result.error ? result.error.message : "تم إرسال الطلب بنجاح.";
}

$("generateBtn").addEventListener("click", () => generate(false));
$("redesignBtn").addEventListener("click", () => generate(true));

async function generate(isRedesign) {
  if (!GENERATE_API_URL) {
    $("status").textContent = "واجهة التطبيق جاهزة. لتوليد الصور فعلياً نحتاج ربط خادم آمن بمزود الصور وإعداد مفتاح API على الخادم.";
    return;
  }
  if (!uploadedFile) {
    $("status").textContent = "ارفع صورة أولاً.";
    return;
  }
  const prompt = $("prompt").value.trim();
  if (!prompt) {
    $("status").textContent = "اكتب وصف التصميم أولاً.";
    return;
  }
  $("generateBtn").disabled = true;
  $("redesignBtn").disabled = true;
  $("status").textContent = isRedesign ? "جارٍ إعداد تصميم مختلف..." : "جارٍ إنشاء التصميم...";
  try {
    const form = new FormData();
    form.append("image", uploadedFile);
    form.append("prompt", prompt);
    form.append("category", selectedCategory);
    form.append("ratio", $("ratio").value);
    form.append("mood", $("mood").value);
    form.append("redesign", String(isRedesign));
    form.append("lockText", String($("lockText").checked));
    form.append("watermark", "مصطفى الطفيلي");
    const session = supabaseClient ? (await supabaseClient.auth.getSession()).data.session : null;
    const headers = session ? {Authorization: `Bearer ${session.access_token}`} : {};
    const response = await fetch(GENERATE_API_URL, {method:"POST", headers, body:form});
    if (!response.ok) throw new Error("تعذر التوليد. تحقق من إعدادات الخادم أو رصيد مزود الصور.");
    const data = await response.json();
    if (!data.imageUrl) throw new Error("استجابة الخادم لا تحتوي على imageUrl.");
    generatedUrl = data.imageUrl;
    $("resultImage").src = generatedUrl;
    $("resultImage").classList.remove("hidden");
    $("emptyResult").classList.add("hidden");
    $("saveBtn").disabled = false;
    $("shareBtn").disabled = false;
    $("redesignBtn").disabled = false;
    $("status").textContent = "اكتمل التصميم.";
  } catch (error) {
    $("status").textContent = error.message || "حدث خطأ غير متوقع.";
  } finally {
    $("generateBtn").disabled = false;
    $("redesignBtn").disabled = false;
  }
}

$("saveBtn").addEventListener("click", async () => {
  if (!generatedUrl) return;
  try {
    const response = await fetch(generatedUrl);
    const blob = await response.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "mustafa-ai-design.png";
    a.click();
    URL.revokeObjectURL(a.href);
  } catch {
    window.open(generatedUrl, "_blank");
  }
});
$("shareBtn").addEventListener("click", async () => {
  if (!generatedUrl) return;
  try {
    const response = await fetch(generatedUrl);
    const blob = await response.blob();
    const file = new File([blob], "mustafa-ai-design.png", {type:blob.type || "image/png"});
    if (navigator.canShare?.({files:[file]})) await navigator.share({files:[file], title:"تصميم من مصطفى AI"});
    else if (navigator.share) await navigator.share({title:"تصميم من مصطفى AI", url:generatedUrl});
    else window.open(generatedUrl, "_blank");
  } catch (error) {
    $("status").textContent = "تعذرت المشاركة من هذا المتصفح.";
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
