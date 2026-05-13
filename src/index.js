export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/' || path === '/index.html') {
      return new Response(getAdminHTML(), {
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
      });
    }

    if (path === '/api/create' && request.method === 'POST') {
      return handleCreate(request, env);
    }

    if (path === '/api/list' && request.method === 'GET') {
      return handleList(env);
    }

    if (path === '/api/delete' && request.method === 'POST') {
      return handleDelete(request, env);
    }

    if (path === '/api/auth' && request.method === 'POST') {
      return handleAuth(request, env);
    }

    const shortCode = path.slice(1);
    if (shortCode) {
      return handleRedirect(shortCode, env);
    }

    return new Response('Not Found', { status: 404 });
  }
};

function generateShortCode(length = 6) {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

async function handleAuth(request, env) {
  try {
    const { password } = await request.json();
    if (password === env.ADMIN_PASSWORD) {
      return new Response(JSON.stringify({ success: true }), {
        headers: { 'Content-Type': 'application/json' }
      });
    }
    return new Response(JSON.stringify({ success: false, error: '密码错误' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: '请求格式错误' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

async function handleCreate(request, env) {
  try {
    const { url: longUrl, password } = await request.json();

    if (password !== env.ADMIN_PASSWORD) {
      return new Response(JSON.stringify({ error: '未授权' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    if (!longUrl) {
      return new Response(JSON.stringify({ error: '请提供网址' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    try {
      new URL(longUrl);
    } catch {
      return new Response(JSON.stringify({ error: '网址格式不正确' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const shortCode = generateShortCode();
    const createdAt = new Date().toISOString();

    await env.SHORTLINK_KV.put(shortCode, JSON.stringify({
      longUrl,
      createdAt,
      visits: 0
    }));

    const requestUrl = new URL(request.url);
    const shortUrl = `${requestUrl.origin}/${shortCode}`;

    return new Response(JSON.stringify({
      success: true,
      shortCode,
      shortUrl,
      longUrl
    }), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: '服务器错误' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

async function handleList(env) {
  try {
    const list = await env.SHORTLINK_KV.list();
    const links = [];

    for (const key of list.keys) {
      const value = await env.SHORTLINK_KV.get(key.name);
      if (value) {
        links.push({
          shortCode: key.name,
          ...JSON.parse(value)
        });
      }
    }

    links.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return new Response(JSON.stringify({ links }), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: '获取列表失败' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

async function handleDelete(request, env) {
  try {
    const { shortCode, password } = await request.json();

    if (password !== env.ADMIN_PASSWORD) {
      return new Response(JSON.stringify({ error: '未授权' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    await env.SHORTLINK_KV.delete(shortCode);

    return new Response(JSON.stringify({ success: true }), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: '删除失败' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

async function handleRedirect(shortCode, env) {
  const value = await env.SHORTLINK_KV.get(shortCode);

  if (!value) {
    return new Response('短链接不存在', { status: 404 });
  }

  const data = JSON.parse(value);

  data.visits = (data.visits || 0) + 1;
  await env.SHORTLINK_KV.put(shortCode, JSON.stringify(data));

  return Response.redirect(data.longUrl, 302);
}

function getAdminHTML() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>短链接管理 - link.liuqingyun.top</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      padding: 20px;
    }
    .container {
      max-width: 800px;
      margin: 0 auto;
    }
    .card {
      background: white;
      border-radius: 16px;
      padding: 30px;
      margin-bottom: 20px;
      box-shadow: 0 10px 40px rgba(0,0,0,0.1);
    }
    h1 {
      color: #333;
      margin-bottom: 20px;
      font-size: 24px;
    }
    .login-form, .create-form {
      display: flex;
      flex-direction: column;
      gap: 15px;
    }
    input {
      padding: 12px 16px;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      font-size: 16px;
      transition: border-color 0.3s;
    }
    input:focus {
      outline: none;
      border-color: #667eea;
    }
    button {
      padding: 12px 24px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 16px;
      cursor: pointer;
      transition: transform 0.2s, box-shadow 0.2s;
    }
    button:hover {
      transform: translateY(-2px);
      box-shadow: 0 5px 20px rgba(102, 126, 234, 0.4);
    }
    button:disabled {
      opacity: 0.6;
      cursor: not-allowed;
      transform: none;
    }
    .result {
      margin-top: 20px;
      padding: 15px;
      background: #f8f9fa;
      border-radius: 8px;
      word-break: break-all;
    }
    .result.success { background: #d4edda; color: #155724; }
    .result.error { background: #f8d7da; color: #721c24; }
    .link-item {
      display: flex;
      align-items: center;
      padding: 15px;
      background: #f8f9fa;
      border-radius: 8px;
      margin-bottom: 10px;
      gap: 15px;
      flex-wrap: wrap;
    }
    .link-info { flex: 1; min-width: 200px; }
    .link-short {
      color: #667eea;
      font-weight: bold;
      text-decoration: none;
    }
    .link-short:hover { text-decoration: underline; }
    .link-long {
      color: #666;
      font-size: 14px;
      margin-top: 5px;
      word-break: break-all;
    }
    .link-meta {
      color: #999;
      font-size: 12px;
      margin-top: 5px;
    }
    .delete-btn {
      background: #dc3545;
      padding: 8px 16px;
      font-size: 14px;
    }
    .delete-btn:hover {
      box-shadow: 0 5px 20px rgba(220, 53, 69, 0.4);
    }
    .hidden { display: none; }
    .logout-btn {
      background: #6c757d;
      float: right;
    }
    @media (max-width: 600px) {
      .link-item { flex-direction: column; align-items: flex-start; }
      .delete-btn { align-self: flex-end; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="card" id="loginCard">
      <h1>短链接管理登录</h1>
      <div class="login-form">
        <input type="password" id="password" placeholder="请输入管理密码">
        <button onclick="login()">登录</button>
      </div>
    </div>

    <div class="card hidden" id="mainCard">
      <h1>
        创建短链接
        <button class="logout-btn" onclick="logout()">退出登录</button>
      </h1>
      <div class="create-form">
        <input type="url" id="longUrl" placeholder="请输入长网址 (例如: https://example.com/very/long/url)">
        <button onclick="createShortLink()">生成短链接</button>
      </div>
      <div id="createResult"></div>
    </div>

    <div class="card hidden" id="listCard">
      <h1>已创建的短链接</h1>
      <div id="linkList"></div>
    </div>
  </div>

  <script>
    let isLoggedIn = false;

    async function login() {
      const password = document.getElementById('password').value;
      if (!password) {
        alert('请输入密码');
        return;
      }

      try {
        const res = await fetch('/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password })
        });
        const data = await res.json();

        if (data.success) {
          isLoggedIn = true;
          sessionStorage.setItem('auth', password);
          document.getElementById('loginCard').classList.add('hidden');
          document.getElementById('mainCard').classList.remove('hidden');
          document.getElementById('listCard').classList.remove('hidden');
          loadLinks();
        } else {
          alert('密码错误');
        }
      } catch (e) {
        alert('登录失败，请重试');
      }
    }

    function logout() {
      isLoggedIn = false;
      sessionStorage.removeItem('auth');
      document.getElementById('loginCard').classList.remove('hidden');
      document.getElementById('mainCard').classList.add('hidden');
      document.getElementById('listCard').classList.add('hidden');
      document.getElementById('password').value = '';
    }

    async function createShortLink() {
      const longUrl = document.getElementById('longUrl').value;
      const password = sessionStorage.getItem('auth');
      const resultDiv = document.getElementById('createResult');

      if (!longUrl) {
        resultDiv.innerHTML = '<div class="result error">请输入网址</div>';
        return;
      }

      try {
        const res = await fetch('/api/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: longUrl, password })
        });
        const data = await res.json();

        if (data.success) {
          resultDiv.innerHTML = \`
            <div class="result success">
              <strong>短链接已生成：</strong><br>
              <a href="\${data.shortUrl}" target="_blank">\${data.shortUrl}</a>
              <button onclick="copyToClipboard('\${data.shortUrl}')" style="margin-left:10px;padding:5px 10px;font-size:14px;">复制</button>
            </div>
          \`;
          document.getElementById('longUrl').value = '';
          loadLinks();
        } else {
          resultDiv.innerHTML = \`<div class="result error">\${data.error}</div>\`;
        }
      } catch (e) {
        resultDiv.innerHTML = '<div class="result error">创建失败，请重试</div>';
      }
    }

    async function loadLinks() {
      const listDiv = document.getElementById('linkList');
      listDiv.innerHTML = '<p style="color:#999;text-align:center;">加载中...</p>';

      try {
        const res = await fetch('/api/list');
        const data = await res.json();

        if (data.links.length === 0) {
          listDiv.innerHTML = '<p style="color:#999;text-align:center;">暂无短链接</p>';
          return;
        }

        listDiv.innerHTML = data.links.map(link => \`
          <div class="link-item">
            <div class="link-info">
              <a href="/\${link.shortCode}" target="_blank" class="link-short">/\${link.shortCode}</a>
              <div class="link-long">\${link.longUrl}</div>
              <div class="link-meta">创建时间: \${new Date(link.createdAt).toLocaleString()} | 访问次数: \${link.visits || 0}</div>
            </div>
            <button class="delete-btn" onclick="deleteLink('\${link.shortCode}')">删除</button>
          </div>
        \`).join('');
      } catch (e) {
        listDiv.innerHTML = '<p style="color:#999;text-align:center;">加载失败</p>';
      }
    }

    async function deleteLink(shortCode) {
      if (!confirm('确定要删除这个短链接吗？')) return;

      const password = sessionStorage.getItem('auth');

      try {
        const res = await fetch('/api/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ shortCode, password })
        });
        const data = await res.json();

        if (data.success) {
          loadLinks();
        } else {
          alert('删除失败');
        }
      } catch (e) {
        alert('删除失败');
      }
    }

    function copyToClipboard(text) {
      navigator.clipboard.writeText(text).then(() => {
        alert('已复制到剪贴板');
      });
    }

    document.getElementById('password').addEventListener('keypress', function(e) {
      if (e.key === 'Enter') login();
    });
    document.getElementById('longUrl').addEventListener('keypress', function(e) {
      if (e.key === 'Enter') createShortLink();
    });
  </script>
</body>
</html>`;
}
