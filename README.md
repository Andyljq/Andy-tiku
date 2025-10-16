Andy题库 - 后端（演示用）

运行（需安装 Node.js）:
1. 进入 backend/ 目录
2. npm install
3. npm start
后端默认监听 4000 端口

说明:
- 简易 JSON 数据存储在 backend/data.json 中（适合演示与初学者）
- 上传文件保存在 backend/uploads/
- 注册返回的用户对象包含 id 和 email；登录会返回一个 session（放在 x-session 请求头中）