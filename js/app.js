// ============ Data Store ============
const DB_KEY = 'ad_quotation_oa_db';

function getDB() {
  const raw = localStorage.getItem(DB_KEY);
  if (raw) return JSON.parse(raw);
  const fresh = {
    users: [],
    orders: [],
    finances: [],
    customers: {},
    company: null,
    visitLogs: [],
    currentUser: null
  };
  saveDB(fresh);
  return fresh;
}

function saveDB(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function generateId() { return Date.now().toString(36) + Math.random().toString(36).substr(2, 6); }
function generateOrderNo() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth()+1).padStart(2,'0');
  const d = String(now.getDate()).padStart(2,'0');
  const db = getDB();
  const todayCount = db.orders.filter(o => o.orderNo && o.orderNo.startsWith(`${y}${m}${d}`)).length + 1;
  return `${y}${m}${d}${String(todayCount).padStart(4,'0')}`;
}
function generateCreditCode(companyName) {
  const ts = Date.now().toString(36).toUpperCase();
  const hash = companyName.split('').reduce((a,c)=>a+c.charCodeAt(0),0).toString(36).toUpperCase();
  return `AD-${hash}-${ts}`;
}
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

// ============ Toast ============
function showToast(msg, type='info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => { toast.remove(); }, 3000);
}

// ============ Modal ============
function showModal(title, bodyHTML, footerHTML='') {
  const overlay = document.getElementById('modal-overlay');
  const box = document.getElementById('modal-box');
  box.innerHTML = `
    <div class="modal-header">
      <span>${title}</span>
      <button class="modal-close" onclick="closeModal()">&times;</button>
    </div>
    <div class="modal-body">${bodyHTML}</div>
    ${footerHTML ? `<div class="modal-footer">${footerHTML}</div>` : ''}
  `;
  overlay.classList.remove('hidden');
}
function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
}

// ============ Auth ============
function getCurrentUser() {
  const db = getDB();
  return db.currentUser ? db.users.find(u => u.id === db.currentUser) : null;
}
function isLoggedIn() { return !!getCurrentUser(); }
function isAdmin() { const u = getCurrentUser(); return u && u.isAdmin; }

function login(companyName, password) {
  const db = getDB();
  const user = db.users.find(u => u.companyName === companyName && u.password === password);
  if (!user) { showToast('公司名称或密码错误', 'error'); return false; }
  db.currentUser = user.id;
  saveDB(db);
  logVisit(user.id, user.companyName);
  return true;
}

function register(companyName, password) {
  const db = getDB();
  if (db.users.find(u => u.companyName === companyName)) {
    showToast('该公司名称已被注册', 'error');
    return false;
  }
  const user = {
    id: generateId(),
    companyName,
    password,
    creditCode: generateCreditCode(companyName),
    isAdmin: db.users.length === 0,
    createdAt: todayStr()
  };
  db.users.push(user);
  if (db.users.length === 1) {
    initDemoData(db, user);
  }
  db.currentUser = user.id;
  saveDB(db);
  logVisit(user.id, user.companyName);
  return true;
}

function logout() {
  const db = getDB();
  db.currentUser = null;
  saveDB(db);
  renderPage('login');
}

function logVisit(userId, userName) {
  const db = getDB();
  db.visitLogs.push({ userId, userName, time: new Date().toISOString(), date: todayStr() });
  saveDB(db);
}

// ============ Demo Data ============
function initDemoData(db, user) {
  db.customers = {
    A: [{ name: '华润集团', notes: '长期合作大客户' }, { name: '万科地产', notes: '' }],
    B: [{ name: '本地餐饮连锁', notes: '季度合作' }, { name: '教育培训机构', notes: '' }],
    C: [{ name: '个体商户A', notes: '临时合作' }]
  };
  const o1 = {
    id: generateId(), userId: user.id, orderNo: '202606150001', customerName: '华润集团',
    orderDate: '2026-06-15', items: [
      { seq:1, content:'户外广告牌', material:'铝塑板', length:5, width:3, unit:'平方米', qty:2, price:500, image:null },
      { seq:2, content:'店面招牌', material:'亚克力', length:3, width:1.5, unit:'平方米', qty:1, price:800, image:null }
    ],
    discount: 100, prepayment: 300, receivedAmount: 300, totalRemark: '需提前3天交货',
    qrcode: null, status: 'partial'
  };
  const o2 = {
    id: generateId(), userId: user.id, orderNo: '202606140002', customerName: '万科地产',
    orderDate: '2026-06-14', items: [
      { seq:1, content:'灯箱广告', material:'LED灯箱', length:2, width:1.2, unit:'平方米', qty:5, price:1200, image:null }
    ],
    discount: 0, prepayment: 6000, receivedAmount: 6000, totalRemark: '', qrcode: null, status: 'paid'
  };
  const o3 = {
    id: generateId(), userId: user.id, orderNo: '202606100003', customerName: '本地餐饮连锁',
    orderDate: '2026-06-10', items: [
      { seq:1, content:'菜单灯箱', material:'软膜', length:1.5, width:0.8, unit:'平方米', qty:3, price:350, image:null }
    ],
    discount: 0, prepayment: 0, receivedAmount: 0, totalRemark: '', qrcode: null, status: 'unpaid'
  };
  o1.totalAmount = calcItemsTotal(o1.items); o1.payableAmount = o1.totalAmount - o1.discount;
  o2.totalAmount = calcItemsTotal(o2.items); o2.payableAmount = o2.totalAmount - o2.discount;
  o3.totalAmount = calcItemsTotal(o3.items); o3.payableAmount = o3.totalAmount - o3.discount;
  db.orders = [o1, o2, o3];
  db.finances = [
    { id: generateId(), type:'income', orderNo:'202606150001', customerName:'华润集团', amount:300, desc:'预付款', date:'2026-06-15' },
    { id: generateId(), type:'income', orderNo:'202606140002', customerName:'万科地产', amount:6000, desc:'全款', date:'2026-06-14' },
    { id: generateId(), type:'expense', orderNo:'', customerName:'', amount:500, desc:'办公耗材', date:'2026-06-13' },
    { id: generateId(), type:'expense', orderNo:'', customerName:'', amount:1200, desc:'房租', date:'2026-06-01' }
  ];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const ds = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const count = Math.floor(Math.random()*5)+1;
    for (let j=0; j<count; j++) {
      db.visitLogs.push({ userId: user.id, userName: user.companyName, time: new Date(d).toISOString(), date: ds });
    }
  }
  db.company = { name: user.companyName, creditCode: user.creditCode, phone: '', address: '', bankAccount: '' };
}
// ============ Helpers ============
function calcItemsTotal(items) {
  return items.reduce((sum, item) => sum + (item.price || 0) * (item.qty || 0), 0);
}
function calcItemM2(item) { return (item.length || 0) * (item.width || 0); }
function calcItemAmount(item) { return (item.price || 0) * (item.qty || 0); }
function formatMoney(n) { return '¥' + (n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function escHtml(s) { return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

// ============ Router ============
let currentPage = '';

function renderPage(page, params) {
  currentPage = page;
  const container = document.getElementById('page-container');
  buildSidebar(page);

  switch(page) {
    case 'login': container.innerHTML = renderLoginPage(); break;
    case 'register': container.innerHTML = renderRegisterPage(); break;
    case 'home': container.innerHTML = renderHomePage(); break;
    case 'order-detail': container.innerHTML = renderOrderDetailPage(params); setTimeout(() => bindOrderDetail(params), 100); break;
    case 'order-create': container.innerHTML = renderOrderCreatePage(); setTimeout(() => bindOrderDetail(null), 100); break;
    case 'order-list': container.innerHTML = renderOrderListPage(); break;
    case 'customers': container.innerHTML = renderCustomersPage(); setTimeout(() => renderCustomerTabContent(), 50); break;
    case 'financial': container.innerHTML = renderFinancialPage(); break;
    case 'company': container.innerHTML = renderCompanyPage(); break;
    case 'admin': container.innerHTML = renderAdminPage(); break;
    case 'my': container.innerHTML = renderMyPage(); break;
    default: container.innerHTML = renderLoginPage();
  }

  if (page !== 'login' && page !== 'register') {
    document.getElementById('sidebar').style.display = 'flex';
  } else {
    document.getElementById('sidebar').style.display = 'none';
    document.getElementById('main-content').style.padding = '0';
  }
}
// ============ Sidebar ============
function buildSidebar(activePage) {
  const nav = document.getElementById('sidebar-nav');
  const user = getCurrentUser();
  const isAdm = user && user.isAdmin;
  nav.innerHTML = `
    <div class="nav-section">功能菜单</div>
    <div class="nav-item ${activePage==='home'?'active':''}" onclick="renderPage('home')"><span class="nav-icon">🏠</span>首页</div>
    <div class="nav-item ${activePage==='order-create'?'active':''}" onclick="renderPage('order-create')"><span class="nav-icon">📝</span>新建订单</div>
    <div class="nav-item ${activePage==='order-list'?'active':''}" onclick="renderPage('order-list')"><span class="nav-icon">📋</span>订单列表</div>
    <div class="nav-item ${activePage==='customers'?'active':''}" onclick="renderPage('customers')"><span class="nav-icon">👥</span>客户群体</div>
    <div class="nav-item ${activePage==='financial'?'active':''}" onclick="renderPage('financial')"><span class="nav-icon">💰</span>财务收支</div>
    <div class="nav-item ${activePage==='company'?'active':''}" onclick="renderPage('company')"><span class="nav-icon">🏢</span>公司管理</div>
    <div class="nav-section">个人</div>
    <div class="nav-item ${activePage==='my'?'active':''}" onclick="renderPage('my')"><span class="nav-icon">👤</span>我的</div>
    ${isAdm ? `<div class="nav-item ${activePage==='admin'?'active':''}" onclick="renderPage('admin')"><span class="nav-icon">⚙️</span>管理后台</div>` : ''}
    <div class="nav-item logout-item" onclick="logout()"><span class="nav-icon">🚪</span>退出登录</div>
  `;
  const sidebarUser = document.getElementById('sidebar-user');
  if (sidebarUser && user) {
    sidebarUser.innerHTML = `${user.companyName}<br><span style="font-size:11px;color:var(--gray-500)">${user.creditCode}</span>`;
  }
}

// ============ Login Page ============
function renderLoginPage() {
  return `
    <div class="auth-container">
      <div class="auth-card">
        <h2>欢迎回来</h2>
        <p class="auth-subtitle">登录广告报价OA系统</p>
        <div class="form-group">
          <label>公司名称</label>
          <input type="text" id="login-company" placeholder="请输入公司名称">
        </div>
        <div class="form-group">
          <label>密码</label>
          <input type="password" id="login-password" placeholder="请输入密码" onkeydown="if(event.key==='Enter')doLogin()">
        </div>
        <button class="btn btn-primary btn-block btn-lg" onclick="doLogin()">登 录</button>
        <div class="auth-link">还没有账号？<a onclick="renderPage('register')">前往注册</a></div>
      </div>
    </div>`;
}
function doLogin() {
  const name = document.getElementById('login-company').value.trim();
  const pwd = document.getElementById('login-password').value.trim();
  if (!name || !pwd) { showToast('请填写完整信息', 'warning'); return; }
  if (login(name, pwd)) {
    showToast('登录成功', 'success');
    document.getElementById('main-content').style.padding = '24px 28px';
    renderPage('home');
  }
}

// ============ Register Page ============
function renderRegisterPage() {
  return `
    <div class="auth-container">
      <div class="auth-card">
        <h2>创建账号</h2>
        <p class="auth-subtitle">注册您的广告公司账号</p>
        <div class="form-group">
          <label>公司名称</label>
          <input type="text" id="reg-company" placeholder="请输入公司名称" oninput="autoGenCode()">
        </div>
        <div class="form-group">
          <label>信用代码（自动生成）</label>
          <input type="text" id="reg-code" class="readonly" readonly placeholder="输入公司名称后自动生成">
        </div>
        <div class="form-group">
          <label>设置密码</label>
          <input type="password" id="reg-password" placeholder="请设置密码">
        </div>
        <button class="btn btn-primary btn-block btn-lg" onclick="doRegister()">注 册</button>
        <div class="auth-link">已有账号？<a onclick="renderPage('login')">返回登录</a></div>
      </div>
    </div>`;
}
function autoGenCode() {
  const name = document.getElementById('reg-company').value.trim();
  document.getElementById('reg-code').value = name ? generateCreditCode(name) : '';
}
function doRegister() {
  const name = document.getElementById('reg-company').value.trim();
  const pwd = document.getElementById('reg-password').value.trim();
  if (!name || !pwd) { showToast('请填写完整信息', 'warning'); return; }
  if (register(name, pwd)) {
    showToast('注册成功', 'success');
    document.getElementById('main-content').style.padding = '24px 28px';
    renderPage('home');
  }
}
// ============ Home Page ============
function renderHomePage() {
  const db = getDB();
  const user = getCurrentUser();
  const myOrders = db.orders.filter(o => o.userId === user.id);
  const todayOrders = myOrders.filter(o => o.orderDate === todayStr());
  const unpaidOrders = myOrders.filter(o => calcOrderStatus(o) === 'unpaid' || calcOrderStatus(o) === 'partial');
  const totalRevenue = db.finances.filter(f => f.type==='income').reduce((s,f)=>s+f.amount,0);

  return `
    <div class="page-header">
      <div>
        <h2>工作台</h2>
        <div class="breadcrumb">欢迎回来，${user.companyName}</div>
      </div>
      <button class="btn btn-primary" onclick="renderPage('order-create')">＋ 新建订单</button>
    </div>
    <div class="stats-grid">
      <div class="stat-card accent-blue">
        <div class="stat-label">全部订单</div>
        <div class="stat-value">${myOrders.length}</div>
        <div class="stat-sub">历史累计</div>
      </div>
      <div class="stat-card accent-green">
        <div class="stat-label">今日订单</div>
        <div class="stat-value">${todayOrders.length}</div>
        <div class="stat-sub">${todayStr()}</div>
      </div>
      <div class="stat-card accent-yellow">
        <div class="stat-label">待结款</div>
        <div class="stat-value">${unpaidOrders.length}</div>
        <div class="stat-sub">未结清/部分结款</div>
      </div>
      <div class="stat-card accent-red">
        <div class="stat-label">总收入</div>
        <div class="stat-value">${formatMoney(totalRevenue)}</div>
        <div class="stat-sub">所有收入汇总</div>
      </div>
    </div>

    <div class="card">
      <div class="card-header flex-between">
        <span>快捷入口</span>
      </div>
      <div class="card-body" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;">
        <button class="btn btn-outline btn-block" onclick="renderPage('order-create')" style="padding:20px;font-size:16px;">📝 新建订单</button>
        <button class="btn btn-outline btn-block" onclick="renderPage('order-list')" style="padding:20px;font-size:16px;">📋 订单列表</button>
        <button class="btn btn-outline btn-block" onclick="renderPage('customers')" style="padding:20px;font-size:16px;">👥 客户群体</button>
        <button class="btn btn-outline btn-block" onclick="renderPage('financial')" style="padding:20px;font-size:16px;">💰 财务收支</button>
        <button class="btn btn-outline btn-block" onclick="renderPage('company')" style="padding:20px;font-size:16px;">🏢 公司管理</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header flex-between">
        <span>最近订单</span>
        <button class="btn btn-sm btn-outline" onclick="renderPage('order-list')">查看全部</button>
      </div>
      <div class="card-body">
        ${renderOrderCards(myOrders.slice(0, 5))}
      </div>
    </div>`;
}
// ============ Order Detail Page ============
let currentEditOrder = null;
let pendingImageIdx = -1;

function renderOrderDetailPage(params) {
  const db = getDB();
  let order = null;
  if (params && params.id) {
    order = db.orders.find(o => o.id === params.id);
  }
  const isNew = !order;
  if (isNew) {
    order = {
      id: '', orderNo: generateOrderNo(), customerName: '', orderDate: todayStr(),
      items: [{ seq:1, content:'', material:'', length:'', width:'', unit:'平方米', qty:'', price:'', image:null }],
      discount: 0, prepayment: 0, receivedAmount: 0, totalRemark: '', qrcode: null,
      status: 'unpaid', totalAmount: 0, payableAmount: 0
    };
  }

  const totalAmount = order.totalAmount || 0;
  const payableAmount = order.payableAmount || 0;
  const receivedAmount = order.receivedAmount || 0;

  let itemsHTML = order.items.map((item, idx) => `
    <tr data-idx="${idx}">
      <td class="text-center">${item.seq}</td>
      <td class="editable" data-field="content" onclick="editCell(this,${idx},'content')">${item.content || '<span style="color:#ccc">点击编辑</span>'}</td>
      <td class="editable" data-field="material" onclick="editCell(this,${idx},'material')">${item.material || '<span style="color:#ccc">点击编辑</span>'}</td>
      <td class="editable" data-field="length" onclick="editCell(this,${idx},'length')">${item.length || '<span style="color:#ccc">0</span>'}</td>
      <td class="editable" data-field="width" onclick="editCell(this,${idx},'width')">${item.width || '<span style="color:#ccc">0</span>'}</td>
      <td class="calc-cell">${calcItemM2(item).toFixed(2)}</td>
      <td class="editable" data-field="unit" onclick="editCell(this,${idx},'unit')">${item.unit || '<span style="color:#ccc">选择</span>'}</td>
      <td class="editable" data-field="qty" onclick="editCell(this,${idx},'qty')">${item.qty || '<span style="color:#ccc">0</span>'}</td>
      <td class="editable" data-field="price" onclick="editCell(this,${idx},'price')">${item.price || '<span style="color:#ccc">0</span>'}</td>
      <td class="money-cell">${formatMoney(calcItemAmount(item))}</td>
      <td class="img-upload-cell">
        ${item.image
          ? `<img class="img-thumb" src="${item.image}" onclick="changeItemImage(${idx})" title="点击更换">`
          : `<div class="img-thumb placeholder" onclick="changeItemImage(${idx})" title="上传样图">📷</div>`}
      </td>
      <td class="actions-cell">
        <button class="btn btn-sm btn-outline" onclick="addOrderItem()" title="下方插入">＋</button>
        ${order.items.length > 1 ? `<button class="btn btn-sm btn-danger" onclick="removeOrderItem(${idx})" title="删除">✕</button>` : ''}
      </td>
    </tr>
  `).join('');

  return `
    <div class="page-header">
      <div>
        <h2>${isNew ? '新建订单' : '订单详情'}</h2>
        <div class="breadcrumb">${isNew ? '创建新报价单' : '编辑报价单'}</div>
      </div>
      <div class="actions">
        ${!isNew ? `<button class="btn btn-outline" onclick="showExportPreview('${order.id}')">📸 导出图片</button>
        <button class="btn btn-outline" onclick="showPaymentModal('${order.id}')">💵 收款管理</button>` : ''}
        <button class="btn btn-primary" onclick="saveOrder('${order.id}', ${isNew})">💾 保存订单</button>
      </div>
    </div>

    <div class="card">
      <div class="card-body">
        <div class="form-row">
          <div class="form-group">
            <label>客户名称</label>
            <input type="text" id="order-customer" value="${escHtml(order.customerName)}" placeholder="输入客户名称">
          </div>
          <div class="form-group">
            <label>下单日期</label>
            <input type="text" id="order-date" class="readonly" value="${order.orderDate}" readonly>
          </div>
          <div class="form-group">
            <label>订单编号</label>
            <input type="text" id="order-no" class="readonly" value="${order.orderNo}" readonly>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header flex-between">
        <span>订单明细</span>
        <button class="btn btn-sm btn-primary" onclick="addOrderItem()">＋ 添加行</button>
      </div>
      <div class="card-body" style="padding:0;">
        <div class="table-wrap">
          <table id="order-items-table">
            <thead>
              <tr>
                <th style="width:50px;">序号</th>
                <th>制作内容</th>
                <th>材质</th>
                <th>长(m)</th>
                <th>宽(m)</th>
                <th>m²数</th>
                <th style="width:90px;">单位</th>
                <th>数量</th>
                <th>单价</th>
                <th style="width:100px;">总金额</th>
                <th style="width:70px;">样图</th>
                <th style="width:70px;">操作</th>
              </tr>
            </thead>
            <tbody id="order-items-body">
              ${itemsHTML}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-body">
        <div class="order-summary">
          <div class="summary-item">
            <div class="s-label">总金额合计</div>
            <div class="s-value" id="sum-total">${formatMoney(totalAmount)}</div>
          </div>
          <div class="summary-item">
            <div class="s-label">优惠金额</div>
            <input type="number" id="order-discount" value="${order.discount||0}" min="0" style="width:100%;padding:6px 10px;border:1px solid var(--gray-300);border-radius:6px;margin-top:4px;" onchange="recalcSummary()">
          </div>
          <div class="summary-item">
            <div class="s-label">应付金额</div>
            <div class="s-value" id="sum-payable">${formatMoney(payableAmount)}</div>
          </div>
          <div class="summary-item">
            <div class="s-label">预付款</div>
            <input type="number" id="order-prepayment" value="${order.prepayment||0}" min="0" style="width:100%;padding:6px 10px;border:1px solid var(--gray-300);border-radius:6px;margin-top:4px;" onchange="recalcSummary()">
          </div>
          <div class="summary-item">
            <div class="s-label">已收金额</div>
            <div class="s-value" id="sum-received">${formatMoney(receivedAmount)}</div>
          </div>
        </div>
        <div class="form-group mt-3">
          <label>总备注</label>
          <textarea id="order-remark" rows="2" placeholder="选填，导出图片时会显示">${escHtml(order.totalRemark||'')}</textarea>
        </div>
      </div>
    </div>

    <input type="file" id="img-upload-input" class="img-upload-input" accept="image/*" onchange="handleImageUpload(event)">
  `;
}

function renderOrderCreatePage() {
  return renderOrderDetailPage(null);
}
// Order detail bindings
function bindOrderDetail(params) {
  const db = getDB();
  if (params && params.id) {
    currentEditOrder = db.orders.find(o => o.id === params.id);
    if (!currentEditOrder) { showToast('订单不存在','error'); renderPage('order-list'); return; }
    currentEditOrder.items = JSON.parse(JSON.stringify(currentEditOrder.items));
  } else {
    currentEditOrder = {
      id: '', orderNo: generateOrderNo(), customerName: '', orderDate: todayStr(),
      items: [{ seq:1, content:'', material:'', length:'', width:'', unit:'平方米', qty:'', price:'', image:null }],
      discount: 0, prepayment: 0, receivedAmount: 0, totalRemark: '', qrcode: null,
      status: 'unpaid', totalAmount: 0, payableAmount: 0
    };
  }
}

function editCell(td, idx, field) {
  if (td.querySelector('input') || td.querySelector('select')) return;
  const item = currentEditOrder.items[idx];
  const currentVal = item[field] || '';

  if (field === 'unit') {
    const options = ['平方米', '套', '项', '米'];
    let html = '<select onchange="commitEditCell(this,'+idx+',\''+field+'\')" onblur="commitEditCell(this,'+idx+',\''+field+'\')" style="width:100%;padding:4px;border:none;outline:none;font-size:13px;">';
    options.forEach(o => html += `<option value="${o}" ${o===currentVal?'selected':''}>${o}</option>`);
    html += '</select>';
    td.classList.add('editing');
    td.innerHTML = html;
    td.querySelector('select').focus();
  } else {
    td.classList.add('editing');
    td.innerHTML = `<input type="${field==='length'||field==='width'||field==='qty'||field==='price'?'number':'text'}" value="${escHtml(String(currentVal))}"
      onblur="commitEditCell(this,${idx},'${field}')" onkeydown="if(event.key==='Enter')this.blur()">`;
    td.querySelector('input').focus();
  }
}

function commitEditCell(el, idx, field) {
  let val;
  if (el.tagName === 'SELECT') val = el.value;
  else val = el.value;

  if (['length','width','qty','price'].includes(field)) {
    val = parseFloat(val) || 0;
  }

  currentEditOrder.items[idx][field] = val;
  currentEditOrder.items = currentEditOrder.items.map((item, i) => ({ ...item, seq: i + 1 }));
  refreshOrderItemsTable();
}

function refreshOrderItemsTable() {
  const tbody = document.getElementById('order-items-body');
  if (!tbody) return;
  tbody.innerHTML = currentEditOrder.items.map((item, idx) => `
    <tr data-idx="${idx}">
      <td class="text-center">${item.seq}</td>
      <td class="editable" data-field="content" onclick="editCell(this,${idx},'content')">${item.content || '<span style="color:#ccc">点击编辑</span>'}</td>
      <td class="editable" data-field="material" onclick="editCell(this,${idx},'material')">${item.material || '<span style="color:#ccc">点击编辑</span>'}</td>
      <td class="editable" data-field="length" onclick="editCell(this,${idx},'length')">${item.length || '<span style="color:#ccc">0</span>'}</td>
      <td class="editable" data-field="width" onclick="editCell(this,${idx},'width')">${item.width || '<span style="color:#ccc">0</span>'}</td>
      <td class="calc-cell">${calcItemM2(item).toFixed(2)}</td>
      <td class="editable" data-field="unit" onclick="editCell(this,${idx},'unit')">${item.unit || '<span style="color:#ccc">选择</span>'}</td>
      <td class="editable" data-field="qty" onclick="editCell(this,${idx},'qty')">${item.qty || '<span style="color:#ccc">0</span>'}</td>
      <td class="editable" data-field="price" onclick="editCell(this,${idx},'price')">${item.price || '<span style="color:#ccc">0</span>'}</td>
      <td class="money-cell">${formatMoney(calcItemAmount(item))}</td>
      <td class="img-upload-cell">
        ${item.image
          ? `<img class="img-thumb" src="${item.image}" onclick="changeItemImage(${idx})" title="点击更换">`
          : `<div class="img-thumb placeholder" onclick="changeItemImage(${idx})" title="上传样图">📷</div>`}
      </td>
      <td class="actions-cell">
        <button class="btn btn-sm btn-outline" onclick="addOrderItem()">＋</button>
        ${currentEditOrder.items.length > 1 ? `<button class="btn btn-sm btn-danger" onclick="removeOrderItem(${idx})">✕</button>` : ''}
      </td>
    </tr>
  `).join('');
  recalcSummary();
}

function addOrderItem() {
  const nextSeq = currentEditOrder.items.length + 1;
  currentEditOrder.items.push({ seq: nextSeq, content:'', material:'', length:'', width:'', unit:'平方米', qty:'', price:'', image:null });
  currentEditOrder.items = currentEditOrder.items.map((item, i) => ({ ...item, seq: i + 1 }));
  refreshOrderItemsTable();
}

function removeOrderItem(idx) {
  if (currentEditOrder.items.length <= 1) return;
  currentEditOrder.items.splice(idx, 1);
  currentEditOrder.items = currentEditOrder.items.map((item, i) => ({ ...item, seq: i + 1 }));
  refreshOrderItemsTable();
}

function changeItemImage(idx) {
  pendingImageIdx = idx;
  document.getElementById('img-upload-input').click();
}

function handleImageUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    if (pendingImageIdx >= 0 && currentEditOrder && currentEditOrder.items[pendingImageIdx]) {
      currentEditOrder.items[pendingImageIdx].image = e.target.result;
      pendingImageIdx = -1;
      refreshOrderItemsTable();
    }
  };
  reader.readAsDataURL(file);
  event.target.value = '';
}

function recalcSummary() {
  const totalAmount = calcItemsTotal(currentEditOrder.items);
  const discount = parseFloat(document.getElementById('order-discount')?.value) || 0;
  const prepayment = parseFloat(document.getElementById('order-prepayment')?.value) || 0;
  const received = currentEditOrder.receivedAmount || 0;
  const payable = Math.max(0, totalAmount - discount);

  const totalEl = document.getElementById('sum-total');
  const payableEl = document.getElementById('sum-payable');
  const receivedEl = document.getElementById('sum-received');
  if (totalEl) totalEl.textContent = formatMoney(totalAmount);
  if (payableEl) payableEl.textContent = formatMoney(payable);
  if (receivedEl) receivedEl.textContent = formatMoney(received);

  currentEditOrder.totalAmount = totalAmount;
  currentEditOrder.payableAmount = payable;
  currentEditOrder.discount = discount;
  currentEditOrder.prepayment = prepayment;
}

function calcOrderStatus(order) {
  const received = order.receivedAmount || 0;
  const payable = order.payableAmount || 0;
  if (payable === 0) return 'unpaid';
  if (received >= payable) return 'paid';
  if (received > 0) return 'partial';
  return 'unpaid';
}
function saveOrder(orderId, isNew) {
  const db = getDB();
  const user = getCurrentUser();
  const customerName = document.getElementById('order-customer').value.trim();
  if (!customerName) { showToast('请填写客户名称', 'warning'); return; }

  const items = currentEditOrder.items.filter(i => i.content || i.material);
  if (items.length === 0) { showToast('请至少填写一条订单明细', 'warning'); return; }

  const discount = parseFloat(document.getElementById('order-discount')?.value) || 0;
  const prepayment = parseFloat(document.getElementById('order-prepayment')?.value) || 0;
  const remark = document.getElementById('order-remark')?.value || '';
  const totalAmount = calcItemsTotal(items);
  const payableAmount = Math.max(0, totalAmount - discount);
  const receivedAmount = currentEditOrder.receivedAmount || 0;

  let status = 'unpaid';
  if (receivedAmount >= payableAmount && payableAmount > 0) status = 'paid';
  else if (receivedAmount > 0) status = 'partial';

  if (isNew) {
    const newOrder = {
      id: generateId(), userId: user.id,
      orderNo: generateOrderNo(),
      customerName,
      orderDate: todayStr(),
      items,
      discount, prepayment, receivedAmount, totalAmount, payableAmount,
      totalRemark: remark,
      qrcode: currentEditOrder.qrcode || null,
      status
    };
    db.orders.push(newOrder);
    if (prepayment > 0) {
      db.finances.push({
        id: generateId(), type:'income', orderNo: newOrder.orderNo,
        customerName, amount: prepayment, desc:'预付款', date: todayStr()
      });
    }
    addToCustomerIfNew(customerName, db);
    currentEditOrder = newOrder;
  } else {
    const order = db.orders.find(o => o.id === orderId);
    if (!order) { showToast('订单不存在', 'error'); return; }
    const oldReceived = order.receivedAmount || 0;
    order.customerName = customerName;
    order.items = items;
    order.discount = discount;
    order.prepayment = prepayment;
    order.receivedAmount = receivedAmount;
    order.totalAmount = totalAmount;
    order.payableAmount = payableAmount;
    order.totalRemark = remark;
    order.status = status;
    if (receivedAmount > oldReceived) {
      const existingIncome = db.finances.find(f => f.orderNo === order.orderNo && f.type === 'income');
      if (existingIncome) {
        existingIncome.amount = receivedAmount;
        existingIncome.date = todayStr();
      } else if (receivedAmount > 0) {
        db.finances.push({
          id: generateId(), type:'income', orderNo: order.orderNo,
          customerName, amount: receivedAmount, desc:'收款', date: todayStr()
        });
      }
    }
    addToCustomerIfNew(customerName, db);
  }
  saveDB(db);
  showToast('订单保存成功', 'success');
  const savedId = currentEditOrder.id || (db.orders[db.orders.length-1]?.id);
  renderPage('order-detail', { id: savedId });
}

function addToCustomerIfNew(customerName, db) {
  if (!db.customers) db.customers = { A: [], B: [], C: [] };
  const allCustomers = [...(db.customers.A||[]), ...(db.customers.B||[]), ...(db.customers.C||[])];
  if (!allCustomers.find(c => c.name === customerName)) {
    if (!db.customers.C) db.customers.C = [];
    db.customers.C.push({ name: customerName, notes: '' });
  }
}

// ============ Payment Modal ============
function showPaymentModal(orderId) {
  const db = getDB();
  const order = db.orders.find(o => o.id === orderId);
  if (!order) return;
  const status = calcOrderStatus(order);
  const statusLabel = status === 'paid' ? '已结款' : status === 'partial' ? '部分结款' : '未结款';
  const statusClass = status === 'paid' ? 'green-card' : status === 'partial' ? 'yellow-card' : 'red-card';

  showModal('收款管理', `
    <div class="payment-status-card ${statusClass}">
      <div class="payment-row"><span class="pr-label">订单编号</span><span class="pr-value">${order.orderNo}</span></div>
      <div class="payment-row"><span class="pr-label">应付金额</span><span class="pr-value">${formatMoney(order.payableAmount||0)}</span></div>
      <div class="payment-row"><span class="pr-label">已收金额</span><span class="pr-value" id="modal-received">${formatMoney(order.receivedAmount||0)}</span></div>
      <div class="payment-row"><span class="pr-label">结款状态</span><span class="pr-value"><span class="badge ${status==='paid'?'badge-success':status==='partial'?'badge-warning':'badge-danger'}">${statusLabel}</span></span></div>
    </div>
    <div class="form-group">
      <label>编辑已收金额</label>
      <input type="number" id="edit-received" value="${order.receivedAmount||0}" min="0" step="0.01" style="width:100%;">
    </div>
    <p class="text-sm text-muted">修改后系统将同步更新财务收入记录</p>
  `, `
    <button class="btn btn-outline" onclick="closeModal()">取消</button>
    <button class="btn btn-primary" onclick="updateReceivedAmount('${orderId}')">确认修改</button>
  `);
}
function updateReceivedAmount(orderId) {
  const db = getDB();
  const order = db.orders.find(o => o.id === orderId);
  if (!order) return;
  const newAmount = parseFloat(document.getElementById('edit-received').value) || 0;
  const oldAmount = order.receivedAmount || 0;
  order.receivedAmount = newAmount;
  order.status = calcOrderStatus(order);
  if (newAmount !== oldAmount) {
    const existingIncome = db.finances.find(f => f.orderNo === order.orderNo && f.type === 'income');
    if (existingIncome) {
      existingIncome.amount = newAmount;
      existingIncome.date = todayStr();
    } else if (newAmount > 0) {
      db.finances.push({
        id: generateId(), type:'income', orderNo: order.orderNo,
        customerName: order.customerName, amount: newAmount, desc:'收款', date: todayStr()
      });
    }
  }
  saveDB(db);
  closeModal();
  showToast('已收金额更新成功', 'success');
  renderPage('order-detail', { id: orderId });
}
// ============ Export Preview ============
function showExportPreview(orderId) {
  const db = getDB();
  const order = db.orders.find(o => o.id === orderId);
  if (!order) return;

  const totalAmount = order.totalAmount || 0;
  const payableAmount = order.payableAmount || 0;

  let itemsRows = order.items.map((item, idx) => `
    <tr>
      <td style="border:1px solid #ccc;padding:6px 8px;text-align:center;">${idx+1}</td>
      <td style="border:1px solid #ccc;padding:6px 8px;">${item.content||''}</td>
      <td style="border:1px solid #ccc;padding:6px 8px;">${item.material||''}</td>
      <td style="border:1px solid #ccc;padding:6px 8px;text-align:center;">${item.length||0}×${item.width||0}</td>
      <td style="border:1px solid #ccc;padding:6px 8px;text-align:center;">${calcItemM2(item).toFixed(2)}</td>
      <td style="border:1px solid #ccc;padding:6px 8px;text-align:center;">${item.unit||''}</td>
      <td style="border:1px solid #ccc;padding:6px 8px;text-align:center;">${item.qty||0}</td>
      <td style="border:1px solid #ccc;padding:6px 8px;text-align:right;">${formatMoney(item.price||0)}</td>
      <td style="border:1px solid #ccc;padding:6px 8px;text-align:right;font-weight:600;">${formatMoney(calcItemAmount(item))}</td>
      <td style="border:1px solid #ccc;padding:6px 8px;text-align:center;">${item.image ? '<span style="font-size:20px;">📷</span>' : ''}</td>
    </tr>
  `).join('');

  const remarkRow = order.totalRemark ? `
    <tr><td colspan="10" style="border:1px solid #ccc;padding:6px 8px;"><strong>备注：</strong>${escHtml(order.totalRemark)}</td></tr>
  ` : '';

  const exportHTML = `
    <div id="export-canvas" style="width:800px;background:white;padding:24px;font-family:'PingFang SC','Microsoft YaHei',sans-serif;font-size:13px;">
      <div style="text-align:center;margin-bottom:20px;">
        <h2 style="margin:0;font-size:22px;">广告报价单</h2>
        <p style="margin:4px 0;color:#666;">${getCurrentUser()?.companyName || ''}</p>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:16px;font-size:13px;">
        <div><strong>客户：</strong>${escHtml(order.customerName)}</div>
        <div><strong>日期：</strong>${order.orderDate}</div>
        <div><strong>编号：</strong>${order.orderNo}</div>
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
        <thead>
          <tr style="background:#f5f5f5;">
            <th style="border:1px solid #ccc;padding:8px;">序号</th>
            <th style="border:1px solid #ccc;padding:8px;">制作内容</th>
            <th style="border:1px solid #ccc;padding:8px;">材质</th>
            <th style="border:1px solid #ccc;padding:8px;">尺寸</th>
            <th style="border:1px solid #ccc;padding:8px;">m²数</th>
            <th style="border:1px solid #ccc;padding:8px;">单位</th>
            <th style="border:1px solid #ccc;padding:8px;">数量</th>
            <th style="border:1px solid #ccc;padding:8px;">单价</th>
            <th style="border:1px solid #ccc;padding:8px;">总金额</th>
            <th style="border:1px solid #ccc;padding:8px;">样图</th>
          </tr>
        </thead>
        <tbody>${itemsRows}${remarkRow}</tbody>
      </table>
      <div style="text-align:right;font-size:15px;border-top:2px solid #333;padding-top:12px;">
        <p>总金额合计：<strong style="font-size:18px;">${formatMoney(totalAmount)}</strong></p>
        ${order.discount > 0 ? `<p>优惠金额：-${formatMoney(order.discount)}</p>` : ''}
        <p>应付金额：<strong style="font-size:20px;color:#3b82f6;">${formatMoney(payableAmount)}</strong></p>
      </div>
      <div style="margin-top:20px;text-align:right;font-size:12px;color:#999;">
        生成时间：${new Date().toLocaleString('zh-CN')}
      </div>
    </div>
  `;

  const overlay = document.createElement('div');
  overlay.className = 'export-preview';
  overlay.innerHTML = `
    <div class="export-preview-content">
      <div class="export-preview-header">
        <strong>导出预览</strong>
        <div>
          <button class="btn btn-sm btn-primary" onclick="downloadExportImage()">📥 下载PNG</button>
          <button class="btn btn-sm btn-outline" onclick="this.closest('.export-preview').remove()">关闭</button>
        </div>
      </div>
      <div style="padding:16px;background:#eee;overflow:auto;max-height:70vh;">
        ${exportHTML}
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
}

async function downloadExportImage() {
  const canvasEl = document.getElementById('export-canvas');
  if (!canvasEl) { showToast('导出内容未找到','error'); return; }
  try {
    if (typeof html2canvas === 'undefined') {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://html2canvas.hertzen.com/dist/html2canvas.min.js';
        script.onload = resolve;
        script.onerror = () => reject(new Error('加载导出库失败'));
        document.head.appendChild(script);
      });
    }
    const canvas = await html2canvas(canvasEl, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
    const link = document.createElement('a');
    const orderNo = currentEditOrder?.orderNo || 'export';
    link.download = '报价单_' + orderNo + '.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('导出成功', 'success');
    const overlay = document.querySelector('.export-preview');
    if (overlay) overlay.remove();
  } catch(e) {
    showToast('导出失败：' + e.message, 'error');
  }
}

// ============ Order List Page ============
function renderOrderListPage() {
  const db = getDB();
  const user = getCurrentUser();
  const orders = db.orders.filter(o => o.userId === user.id).sort((a,b) => b.orderNo.localeCompare(a.orderNo));

  return `
    <div class="page-header">
      <div>
        <h2>订单列表</h2>
        <div class="breadcrumb">共 ${orders.length} 个订单</div>
      </div>
      <button class="btn btn-primary" onclick="renderPage('order-create')">＋ 新建订单</button>
    </div>
    <div class="order-list">
      ${renderOrderCards(orders)}
    </div>`;
}

function renderOrderCards(orders) {
  if (orders.length === 0) return '<div class="empty-state"><div class="empty-icon">📋</div><p>暂无订单数据</p></div>';
  return orders.map(o => {
    const status = calcOrderStatus(o);
    const statusLabel = status === 'paid' ? '已结款' : status === 'partial' ? '部分结款' : '未结款';
    const statusBadge = status === 'paid' ? 'badge-success' : status === 'partial' ? 'badge-warning' : 'badge-danger';
    const stripeColor = status === 'paid' ? 'stripe-green' : status === 'partial' ? 'stripe-yellow' : 'stripe-red';
    const cardBg = status === 'paid' ? 'status-paid' : status === 'partial' ? 'status-partial' : 'status-unpaid';
    return `
      <div class="order-card ${cardBg}" onclick="renderPage('order-detail',{id:'${o.id}'})">
        <div class="oc-stripe ${stripeColor}"></div>
        <div class="oc-body">
          <div class="oc-info">
            <div class="oc-name">${escHtml(o.customerName)}</div>
            <div class="oc-meta">订单号：${o.orderNo}　｜　${o.orderDate}</div>
          </div>
          <div class="oc-amounts">
            <div class="oc-amount">${formatMoney(o.payableAmount||0)}</div>
            <div class="oc-amount-sm">已收 ${formatMoney(o.receivedAmount||0)}　<span class="badge ${statusBadge}">${statusLabel}</span></div>
          </div>
          <div class="oc-actions" onclick="event.stopPropagation()">
            <button class="btn btn-sm btn-outline" onclick="showPaymentModal('${o.id}')">💵</button>
            <button class="btn btn-sm btn-outline" onclick="showExportPreview('${o.id}')">📸</button>
          </div>
        </div>
      </div>`;
  }).join('');
}
// ============ Customers Page ============
let currentCustomerTab = 'A';

function renderCustomersPage() {
  const db = getDB();
  if (!db.customers) db.customers = { A: [], B: [], C: [] };
  return `
    <div class="page-header">
      <div>
        <h2>客户群体</h2>
        <div class="breadcrumb">客户分类管理</div>
      </div>
    </div>
    <div class="tabs" id="customer-tabs">
      <div class="tab active" data-tab="A" onclick="switchCustomerTab('A')">A类客户 (${(db.customers.A||[]).length})</div>
      <div class="tab" data-tab="B" onclick="switchCustomerTab('B')">B类客户 (${(db.customers.B||[]).length})</div>
      <div class="tab" data-tab="C" onclick="switchCustomerTab('C')">C类客户 (${(db.customers.C||[]).length})</div>
    </div>
    <div id="customer-tab-content"></div>
  `;
}

function renderCustomerTabContent() {
  const db = getDB();
  const customers = (db.customers && db.customers[currentCustomerTab]) ? db.customers[currentCustomerTab] : [];
  let html = `
    <div class="card">
      <div class="card-header flex-between">
        <span>${currentCustomerTab}类客户列表</span>
        <button class="btn btn-sm btn-primary" onclick="addCustomer()">＋ 添加客户</button>
      </div>
      <div class="card-body">
        ${customers.length === 0 ? '<div class="empty-state"><div class="empty-icon">👥</div><p>暂无客户</p></div>' : ''}
        ${customers.map((c, i) => `
          <div class="company-info-row">
            <div class="ci-label">${escHtml(c.name)}</div>
            <div class="ci-value">${c.notes || '无备注'}</div>
            <div style="display:flex;gap:8px;">
              <button class="btn btn-sm btn-outline" onclick="editCustomer(${i})">编辑</button>
              <button class="btn btn-sm btn-outline" onclick="moveCustomer(${i})">移动</button>
              <button class="btn btn-sm btn-danger" onclick="deleteCustomer(${i})">删除</button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
    <div class="card">
      <div class="card-header"><span>${currentCustomerTab}类客户相关订单</span></div>
      <div class="card-body">
        ${renderCustomerOrders()}
      </div>
    </div>
  `;
  const el = document.getElementById('customer-tab-content');
  if (el) el.innerHTML = html;
}

function switchCustomerTab(tab) {
  currentCustomerTab = tab;
  document.querySelectorAll('#customer-tabs .tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  renderCustomerTabContent();
}
function renderCustomerOrders() {
  const db = getDB();
  const user = getCurrentUser();
  const customerNames = (db.customers[currentCustomerTab] || []).map(c => c.name);
  const relatedOrders = db.orders.filter(o => o.userId === user.id && customerNames.includes(o.customerName));
  return relatedOrders.length === 0 ? '<div class="empty-state"><p>暂无相关订单</p></div>' : renderOrderCards(relatedOrders);
}

function addCustomer() {
  showModal('添加客户', `
    <div class="form-group"><label>客户名称</label><input type="text" id="new-cust-name" placeholder="输入客户名称"></div>
    <div class="form-group"><label>备注</label><input type="text" id="new-cust-notes" placeholder="选填"></div>
  `, `<button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveNewCustomer()">确认添加</button>`);
}
function saveNewCustomer() {
  const name = document.getElementById('new-cust-name').value.trim();
  if (!name) { showToast('请输入客户名称','warning'); return; }
  const db = getDB();
  if (!db.customers) db.customers = { A:[], B:[], C:[] };
  if (!db.customers[currentCustomerTab]) db.customers[currentCustomerTab] = [];
  db.customers[currentCustomerTab].push({ name, notes: document.getElementById('new-cust-notes').value.trim() });
  saveDB(db);
  closeModal();
  showToast('客户添加成功','success');
  renderCustomerTabContent();
}
function editCustomer(idx) {
  const db = getDB();
  const c = db.customers[currentCustomerTab][idx];
  showModal('编辑客户', `
    <div class="form-group"><label>客户名称</label><input type="text" id="edit-cust-name" value="${escHtml(c.name)}"></div>
    <div class="form-group"><label>备注</label><input type="text" id="edit-cust-notes" value="${escHtml(c.notes||'')}"></div>
  `, `<button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveEditCustomer(${idx})">保存</button>`);
}
function saveEditCustomer(idx) {
  const db = getDB();
  db.customers[currentCustomerTab][idx].name = document.getElementById('edit-cust-name').value.trim();
  db.customers[currentCustomerTab][idx].notes = document.getElementById('edit-cust-notes').value.trim();
  saveDB(db);
  closeModal();
  showToast('客户信息已更新','success');
  renderCustomerTabContent();
}
function moveCustomer(idx) {
  const db = getDB();
  const c = db.customers[currentCustomerTab][idx];
  const tabs = ['A','B','C'].filter(t => t !== currentCustomerTab);
  showModal('移动客户', `
    <p>将「${escHtml(c.name)}」移动到：</p>
    ${tabs.map(t => `<button class="btn btn-outline btn-block mt-2" onclick="doMoveCustomer(${idx},'${t}')">${t}类客户</button>`).join('')}
  `);
}
function doMoveCustomer(idx, targetTab) {
  const db = getDB();
  const c = db.customers[currentCustomerTab].splice(idx, 1)[0];
  if (!db.customers[targetTab]) db.customers[targetTab] = [];
  db.customers[targetTab].push(c);
  saveDB(db);
  closeModal();
  showToast('客户已移至'+targetTab+'类','success');
  renderCustomerTabContent();
}
function deleteCustomer(idx) {
  if (!confirm('确认删除该客户？')) return;
  const db = getDB();
  db.customers[currentCustomerTab].splice(idx, 1);
  saveDB(db);
  showToast('客户已删除','success');
  renderCustomerTabContent();
}
// ============ Financial Page ============
let financialTab = 'all';
function renderFinancialPage() {
  const db = getDB();
  const user = getCurrentUser();
  const userOrderNos = db.orders.filter(o => o.userId === user.id).map(o => o.orderNo);
  const finances = db.finances.filter(f => {
    if (f.type === 'income') return userOrderNos.includes(f.orderNo) || f.orderNo === '';
    return true;
  });
  const totalIncome = finances.filter(f => f.type==='income').reduce((s,f)=>s+f.amount,0);
  const totalExpense = finances.filter(f => f.type==='expense').reduce((s,f)=>s+f.amount,0);
  const balance = totalIncome - totalExpense;

  return `
    <div class="page-header">
      <div>
        <h2>财务收支</h2>
        <div class="breadcrumb">收支管理与统计</div>
      </div>
      <div class="actions">
        <button class="btn btn-success" onclick="showAddFinance('income')">＋ 添加收入</button>
        <button class="btn btn-danger" onclick="showAddFinance('expense')">＋ 添加支出</button>
      </div>
    </div>
    <div class="stats-grid">
      <div class="stat-card accent-green">
        <div class="stat-label">总收入</div>
        <div class="stat-value">${formatMoney(totalIncome)}</div>
      </div>
      <div class="stat-card accent-red">
        <div class="stat-label">总支出</div>
        <div class="stat-value">${formatMoney(totalExpense)}</div>
      </div>
      <div class="stat-card ${balance>=0?'accent-blue':'accent-red'}">
        <div class="stat-label">结余</div>
        <div class="stat-value">${formatMoney(balance)}</div>
      </div>
    </div>

    <div class="financial-tabs">
      <div class="financial-tab ${financialTab==='all'?'active':''}" onclick="switchFinancialTab('all')">全部</div>
      <div class="financial-tab ${financialTab==='income'?'active':''}" onclick="switchFinancialTab('income')">收入</div>
      <div class="financial-tab ${financialTab==='expense'?'active':''}" onclick="switchFinancialTab('expense')">支出</div>
    </div>

    <div class="card">
      <div class="card-body" style="padding:0;">
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>日期</th><th>类型</th><th>订单编号</th><th>关联客户</th><th>说明</th><th style="text-align:right;">金额</th><th>操作</th></tr>
            </thead>
            <tbody id="finance-tbody">
              ${renderFinanceRows(finances)}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;
}
function renderFinanceRows(finances) {
  let rows = finances.filter(f => financialTab==='all' || f.type===financialTab);
  if (rows.length === 0) return '<tr><td colspan="7" class="empty-state"><p>暂无数据</p></td></tr>';
  return rows.sort((a,b) => b.date.localeCompare(a.date)).map(f => `
    <tr>
      <td>${f.date}</td>
      <td><span class="badge ${f.type==='income'?'badge-success':'badge-danger'}">${f.type==='income'?'收入':'支出'}</span></td>
      <td>${f.orderNo || '-'}</td>
      <td>${f.customerName || '-'}</td>
      <td>${f.desc || ''}</td>
      <td class="money-cell" style="color:${f.type==='income'?'var(--success)':'var(--danger)'};">${formatMoney(f.amount)}</td>
      <td class="actions-cell"><button class="btn btn-sm btn-danger" onclick="deleteFinance('${f.id}')">删除</button></td>
    </tr>
  `).join('');
}
function switchFinancialTab(tab) {
  financialTab = tab;
  renderPage('financial');
}
function showAddFinance(type) {
  const db = getDB();
  const user = getCurrentUser();
  const userOrders = db.orders.filter(o => o.userId === user.id);
  showModal('添加'+(type==='income'?'收入':'支出')+'记录', `
    <div class="form-group"><label>金额</label><input type="number" id="fin-amount" min="0" step="0.01"></div>
    <div class="form-group"><label>说明</label><input type="text" id="fin-desc" placeholder="款项说明"></div>
    ${type==='income' ? `
    <div class="form-group"><label>关联订单（选填）</label>
      <select id="fin-order">
        <option value="">不关联订单</option>
        ${userOrders.map(o => `<option value="${o.orderNo}">${o.orderNo} - ${escHtml(o.customerName)}</option>`).join('')}
      </select>
    </div>` : ''}
  `, `<button class="btn btn-outline" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveFinance('${type}')">确认</button>`);
}
function saveFinance(type) {
  const db = getDB();
  const amount = parseFloat(document.getElementById('fin-amount').value) || 0;
  if (amount <= 0) { showToast('请输入有效金额','warning'); return; }
  const orderNo = document.getElementById('fin-order')?.value || '';
  const order = orderNo ? db.orders.find(o => o.orderNo === orderNo) : null;
  db.finances.push({
    id: generateId(), type, orderNo,
    customerName: order ? order.customerName : '',
    amount, desc: document.getElementById('fin-desc').value,
    date: todayStr()
  });
  saveDB(db);
  closeModal();
  showToast('记录添加成功','success');
  renderPage('financial');
}
function deleteFinance(id) {
  if (!confirm('确认删除该记录？')) return;
  const db = getDB();
  db.finances = db.finances.filter(f => f.id !== id);
  saveDB(db);
  showToast('记录已删除','success');
  renderPage('financial');
}
// ============ Company Page ============
function renderCompanyPage() {
  const db = getDB();
  const user = getCurrentUser();
  if (!db.company) db.company = { name: user.companyName, creditCode: user.creditCode, phone: '', address: '', bankAccount: '' };

  return `
    <div class="page-header">
      <div>
        <h2>公司管理</h2>
        <div class="breadcrumb">维护公司基本信息</div>
      </div>
    </div>
    <div class="card company-card">
      <div class="card-header">公司信息</div>
      <div class="card-body">
        <div class="company-info-row">
          <div class="ci-label">公司名称</div>
          <div class="ci-value"><input type="text" id="comp-name" value="${escHtml(db.company.name||'')}" style="width:100%;padding:6px 10px;border:1px solid var(--gray-300);border-radius:4px;"></div>
        </div>
        <div class="company-info-row">
          <div class="ci-label">信用代码</div>
          <div class="ci-value" style="color:var(--gray-500);">${db.company.creditCode||user.creditCode}</div>
        </div>
        <div class="company-info-row">
          <div class="ci-label">联系电话</div>
          <div class="ci-value"><input type="text" id="comp-phone" value="${escHtml(db.company.phone||'')}" style="width:100%;padding:6px 10px;border:1px solid var(--gray-300);border-radius:4px;"></div>
        </div>
        <div class="company-info-row">
          <div class="ci-label">公司地址</div>
          <div class="ci-value"><input type="text" id="comp-address" value="${escHtml(db.company.address||'')}" style="width:100%;padding:6px 10px;border:1px solid var(--gray-300);border-radius:4px;"></div>
        </div>
        <div class="company-info-row">
          <div class="ci-label">银行账号</div>
          <div class="ci-value"><input type="text" id="comp-bank" value="${escHtml(db.company.bankAccount||'')}" style="width:100%;padding:6px 10px;border:1px solid var(--gray-300);border-radius:4px;"></div>
        </div>
        <button class="btn btn-primary mt-3" onclick="saveCompany()">保存公司信息</button>
      </div>
    </div>`;
}
function saveCompany() {
  const db = getDB();
  db.company = {
    name: document.getElementById('comp-name').value.trim(),
    creditCode: db.company?.creditCode || getCurrentUser().creditCode,
    phone: document.getElementById('comp-phone').value.trim(),
    address: document.getElementById('comp-address').value.trim(),
    bankAccount: document.getElementById('comp-bank').value.trim()
  };
  saveDB(db);
  showToast('公司信息已保存','success');
}

// ============ My Page ============
function renderMyPage() {
  const user = getCurrentUser();
  const db = getDB();
  const myOrders = db.orders.filter(o => o.userId === user.id);
  const totalIncome = db.finances
    .filter(f => f.type==='income' && myOrders.some(o => o.orderNo === f.orderNo))
    .reduce((s,f) => s+f.amount, 0);

  return `
    <div class="my-page-header">
      <div class="my-avatar">🏢</div>
      <div>
        <div class="my-name">${user.companyName}</div>
        <div class="my-code">${user.creditCode}</div>
      </div>
    </div>

    <div class="stats-grid mb-4">
      <div class="stat-card accent-blue"><div class="stat-label">订单总数</div><div class="stat-value">${myOrders.length}</div></div>
      <div class="stat-card accent-green"><div class="stat-label">总收款</div><div class="stat-value">${formatMoney(totalIncome)}</div></div>
    </div>

    <div class="menu-list">
      <div class="menu-item" onclick="renderPage('company')"><span>公司管理</span><span class="menu-arrow">→</span></div>
      <div class="menu-item" onclick="renderPage('financial')"><span>财务收支</span><span class="menu-arrow">→</span></div>
      <div class="menu-item" onclick="logout()"><span style="color:var(--danger);">退出登录</span><span class="menu-arrow" style="color:var(--danger);">→</span></div>
      ${user.isAdmin ? `<div class="menu-item admin-entry" onclick="renderPage('admin')"><span>⚙️ 管理后台</span><span class="menu-arrow">→</span></div>` : ''}
    </div>`;
}

// ============ Admin Page ============
function renderAdminPage() {
  if (!isAdmin()) { showToast('无权限访问','error'); renderPage('home'); return ''; }
  const db = getDB();
  const todayVisits = db.visitLogs.filter(v => v.date === todayStr());
  const todayCount = todayVisits.length;

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const ds = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const count = db.visitLogs.filter(v => v.date === ds).length;
    days.push({ date: ds.substring(5), count });
  }
  const maxCount = Math.max(1, ...days.map(d => d.count));

  const visitorMap = {};
  db.visitLogs.forEach(v => {
    if (!visitorMap[v.userId]) visitorMap[v.userId] = { name: v.userName, count: 0, lastTime: v.time };
    visitorMap[v.userId].count++;
    if (v.time > visitorMap[v.userId].lastTime) visitorMap[v.userId].lastTime = v.time;
  });
  const visitors = Object.values(visitorMap);

  return `
    <div class="page-header">
      <div>
        <h2>管理后台</h2>
        <div class="breadcrumb">用户访问数据分析</div>
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-card accent-blue">
        <div class="stat-label">今日访问人数</div>
        <div class="stat-value">${todayCount}</div>
        <div class="stat-sub">${todayStr()}</div>
      </div>
      <div class="stat-card accent-green">
        <div class="stat-label">总访问用户</div>
        <div class="stat-value">${visitors.length}</div>
        <div class="stat-sub">独立用户数</div>
      </div>
      <div class="stat-card accent-yellow">
        <div class="stat-label">总访问次数</div>
        <div class="stat-value">${db.visitLogs.length}</div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">近7天访问趋势</div>
      <div class="card-body">
        <div class="chart-placeholder">
          <div class="chart-bars">
            ${days.map(d => `
              <div class="chart-bar-wrap">
                <div class="chart-bar-value">${d.count}</div>
                <div class="chart-bar" style="height:${Math.max(4,(d.count/maxCount)*140)}px;"></div>
                <div class="chart-bar-label">${d.date}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">访问用户列表</div>
      <div class="card-body" style="padding:0;">
        <div class="table-wrap">
          <table>
            <thead><tr><th>用户名</th><th>最近访问时间</th><th>访问次数</th></tr></thead>
            <tbody>
              ${visitors.length === 0 ? '<tr><td colspan="3" class="empty-state"><p>暂无数据</p></td></tr>' :
                visitors.sort((a,b) => b.lastTime.localeCompare(a.lastTime)).map(v => `
                  <tr>
                    <td>${v.name}</td>
                    <td>${new Date(v.lastTime).toLocaleString('zh-CN')}</td>
                    <td><span class="badge badge-info">${v.count} 次</span></td>
                  </tr>
                `).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>`;
}

// ============ Init ============
function init() {
  if (!isLoggedIn()) {
    document.getElementById('sidebar').style.display = 'none';
    document.getElementById('main-content').style.padding = '0';
    renderPage('login');
  } else {
    document.getElementById('main-content').style.padding = '24px 28px';
    renderPage('home');
  }
}

document.addEventListener('DOMContentLoaded', init);
document.addEventListener('click', function(e) {
  if (e.target.id === 'modal-overlay') closeModal();
});
// ============ Loading Screen ============
window.addEventListener('load', function() {
  setTimeout(function() {
    var loader = document.getElementById('loading-screen');
    if (loader) loader.classList.add('hidden');
  }, 600);
});