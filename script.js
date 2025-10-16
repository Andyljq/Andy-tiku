// Simple frontend (vanilla JS) for Andy题库
const api = {
  get: (path) => fetch(API_BASE + path).then(r=>r.json()),
  postJSON: (path, body, session) => fetch(API_BASE + path, {method:'POST', headers: {'Content-Type':'application/json', 'x-session': session}, body: JSON.stringify(body)}).then(r=>r.json()),
  postForm: (path, form, session) => fetch(API_BASE + path, {method:'POST', headers: {'x-session': session}, body: form}).then(r=>r.json()),
  del: (path, session) => fetch(API_BASE + path, {method:'DELETE', headers: {'x-session': session}}).then(r=>r.json())
};

let appState = { session: null, user: null, categories: [], selectedCat: null };

function $(s){ return document.querySelector(s); }
function $all(s){ return Array.from(document.querySelectorAll(s)); }

async function loadCategories(){
  const cats = await api.get('/categories');
  appState.categories = cats;
  renderCategories();
}

function renderCategories(){
  const wrap = $('#categories');
  wrap.innerHTML = '';
  const all = document.createElement('div');
  all.className = 'cat-item ' + (appState.selectedCat ? '' : 'active');
  all.textContent = '全部';
  all.onclick = ()=>{ appState.selectedCat = null; loadQuestions(); renderCategories(); };
  wrap.appendChild(all);
  appState.categories.forEach(c=>{
    const d = document.createElement('div');
    d.className = 'cat-item ' + (appState.selectedCat===c.id ? 'active':'' );
    d.innerHTML = '<span>'+c.name+'</span><small class="small">'+(new Date(c.created_at).toLocaleDateString())+'</small>';
    d.onclick = ()=>{ appState.selectedCat = c.id; loadQuestions(); renderCategories(); };
    wrap.appendChild(d);
  });
}

async function loadQuestions(){
  const qWrap = $('#question-list');
  qWrap.innerHTML = '<div class="small">加载中...</div>';
  let url = '/questions';
  if (appState.selectedCat) url += '?category=' + appState.selectedCat;
  const qs = await api.get(url);
  if(!qs || qs.length===0){ qWrap.innerHTML = '<div class="small">暂无错题 — 尝试上传第一个！</div>'; return; }
  qWrap.innerHTML = '';
  qs.forEach(r=>{
    const div = document.createElement('div');
    div.className = 'question';
    div.innerHTML = `
      <div class="q-left">${r.category_id ? r.category_id[0] : '题'}</div>
      <div style="flex:1">
        <div style="font-weight:600">${r.title || '（无标题）'}</div>
        <div class="small">${(r.question_type || '题目')} · ${(r.created_at?new Date(r.created_at).toLocaleString():'')}</div>
        <div style="margin-top:8px" class="small">${r.content || ''}</div>
        ${r.file_path ? '<div style="margin-top:8px"><a href="http://localhost:4000'+r.file_path+'" target="_blank">查看附件</a></div>' : ''}
      </div>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${appState.user && appState.user.id===r.user_id ? '<button class="btn" onclick="deleteQ(\\''+r.id+'\\')">删除</button>' : ''}
      </div>
    `;
    qWrap.appendChild(div);
  });
}

function showModal(html){
  const modal = $('#modal');
  modal.innerHTML = '<div class="card">'+html+'</div>';
  modal.classList.remove('hidden');
}
function hideModal(){ $('#modal').classList.add('hidden'); $('#modal').innerHTML = ''; }

function renderUserArea(){
  const ua = $('#user-area');
  if(appState.user){
    ua.innerHTML = '<div style="display:flex;gap:12px;align-items:center;"><div style="color:#666">'+appState.user.email+'</div><button id="logout-btn" class="btn ghost">登出</button></div>';
    $('#logout-btn').onclick = ()=>{ appState.session = null; appState.user = null; renderUserArea(); };
  }else{
    ua.innerHTML = '';
  }
  // show/hide login button
  $('#login-btn').style.display = appState.user ? 'none' : 'inline-block';
}

document.addEventListener('DOMContentLoaded', ()=>{
  loadCategories();
  loadQuestions();
  renderUserArea();

  $('#login-btn').onclick = ()=>{ showLogin(); };
  $('#upload-btn').onclick = ()=>{ showUpload(); };
  $('#add-cat-btn').onclick = ()=>{ showAddCategory(); };
  $('#modal').onclick = (e)=>{ if(e.target.id==='modal') hideModal(); };
});

function showLogin(){
  showModal(`
    <h3>登录 / 注册</h3>
    <div style="margin-top:8px">
      <input id="in-email" class="input" placeholder="邮箱" />
      <input id="in-pass" type="password" class="input" placeholder="密码" style="margin-top:8px"/>
      <div style="display:flex;gap:8px;margin-top:12px">
        <button id="btn-login" class="btn">登录</button>
        <button id="btn-register" class="btn ghost">注册</button>
      </div>
      <div id="auth-msg" class="footer-note"></div>
    </div>
  `);
  $('#btn-login').onclick = async ()=>{
    const email = $('#in-email').value.trim();
    const password = $('#in-pass').value.trim();
    const res = await api.postJSON('/auth/login', {email,password});
    if(res.error){ $('#auth-msg').textContent = res.error; return; }
    appState.session = res.session;
    appState.user = { id: res.id, email: res.email };
    hideModal(); renderUserArea(); loadQuestions();
  };
  $('#btn-register').onclick = async ()=>{
    const email = $('#in-email').value.trim();
    const password = $('#in-pass').value.trim();
    const res = await api.postJSON('/auth/register', {email,password});
    if(res.error){ $('#auth-msg').textContent = res.error; return; }
    // auto-login after register
    const r2 = await api.postJSON('/auth/login', {email,password});
    appState.session = r2.session;
    appState.user = { id: r2.id, email: r2.email };
    hideModal(); renderUserArea(); loadQuestions();
  };
}

function showUpload(){
  if(!appState.user){ alert('请先登录'); return; }
  const catOptions = appState.categories.map(c=>`<option value="${c.id}">${c.name}</option>`).join('');
  showModal(`
    <h3>上传错题</h3>
    <div style="margin-top:8px">
      <input id="q-title" class="input" placeholder="题目标题" />
      <textarea id="q-content" class="input" placeholder="题目或解析（可选）" style="margin-top:8px"></textarea>
      <div style="display:flex;gap:8px;margin-top:8px">
        <select id="q-cat" class="input"><option value=''>不选择</option>${catOptions}</select>
        <input id="q-file" type="file" />
      </div>
      <div style="display:flex;gap:8px;margin-top:12px">
        <button id="btn-submit" class="btn">提交</button>
        <button id="btn-cancel" class="btn ghost">取消</button>
      </div>
      <div id="upload-msg" class="footer-note"></div>
    </div>
  `);
  $('#btn-cancel').onclick = hideModal;
  $('#btn-submit').onclick = async ()=>{
    const fd = new FormData();
    fd.append('title', $('#q-title').value);
    fd.append('content', $('#q-content').value);
    const f = $('#q-file').files[0];
    if(f) fd.append('file', f);
    const cat = $('#q-cat').value;
    if(cat) fd.append('category_id', cat);
    const res = await api.postForm('/questions', fd, appState.session);
    if(res.error){ $('#upload-msg').textContent = res.error; return; }
    hideModal(); loadQuestions();
  };
}

function showAddCategory(){
  if(!appState.user){ alert('请先登录'); return; }
  showModal(`
    <h3>新建分类</h3>
    <input id="new-cat" class="input" placeholder="分类名称" />
    <div style="display:flex;gap:8px;margin-top:12px">
      <button id="create-cat" class="btn">创建</button>
      <button id="cancel-cat" class="btn ghost">取消</button>
    </div>
    <div id="cat-msg" class="footer-note"></div>
  `);
  $('#cancel-cat').onclick = hideModal;
  $('#create-cat').onclick = async ()=>{
    const name = $('#new-cat').value.trim();
    if(!name) { $('#cat-msg').textContent = '请输入名称'; return; }
    const res = await api.postJSON('/categories', {name}, appState.session);
    if(res.error){ $('#cat-msg').textContent = res.error; return; }
    hideModal(); loadCategories();
  };
}

async function deleteQ(id){
  if(!confirm('确认删除？')) return;
  const res = await api.del('/questions/' + id, appState.session);
  if(res.error) alert(res.error);
  loadQuestions();
}