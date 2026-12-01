# 上线步骤（一次性，大约 30 分钟）

你只需要注册账号、复制粘贴几样东西。代码都已经写好了。

## 第 1 步：GitHub（放代码，免费）
1. 打开 https://github.com/signup 注册一个账号。
2. 打开 https://claude.ai/connect-github 把 GitHub 连到 Claude。
3. 告诉我"GitHub 好了"。我会建好仓库、上传代码、打开网站托管。

## 第 2 步：Supabase（存数据和登录，免费）
1. 打开 https://supabase.com ，点 Start your project，选 "Continue with GitHub"。
2. 点 New project：
   - Name 随便填，比如 planner
   - Database Password 点 Generate，不用记
   - Region 选 **Southeast Asia (Singapore)**，离上海最近
3. 等大约 2 分钟项目建好。
4. 左边点 **SQL Editor**，把我发你的 `schema.sql` 全部粘进去，点 Run。
5. 再新建一个查询，粘 `setup_family.sql`，把里面的孩子名字、你的邮箱、爸爸的 Outlook 邮箱换掉，点 Run。
6. 左边点 **Project Settings → API**，把 **Project URL** 和 **anon public** 那串 key 复制发给我。
   （另外一个 **service_role** key 不要发到聊天里，第 4 步你自己粘到 Google 里。）
7. 左边点 **Authentication → URL Configuration**，Site URL 填我给你的网站地址。

## 第 3 步：iPad 上安装
1. 在 iPad 的 Safari 打开网站地址，输入你的邮箱，点邮件里的链接登录。
2. 点分享按钮 → **添加到主屏幕**。以后孩子点图标就打开。
3. 爸爸在他手机上同样操作，用他的 Outlook 邮箱登录。

## 第 4 步：Gmail 自动导入
1. 在电脑上打开 https://script.google.com ，用你的 Gmail 账号，点 New project。
2. 把 `Code.gs` 的内容全部粘进去，保存。
3. 左边齿轮 **Project Settings → Script properties**，添加 4 项：
   - `SUPABASE_URL`：第 2 步的 Project URL
   - `SUPABASE_SERVICE_KEY`：第 2 步的 service_role key
   - `FAMILY_ID`：我会告诉你
   - `SCHOOL_DOMAIN`：学校邮箱后缀，比如 school.org
4. 回到代码页，上面函数选 `install`，点 Run，按提示允许访问 Gmail。
5. 以后每 15 分钟它会看一次新邮件。学校的邮件和你打了 **Planner** 标签的邮件（比如活动报名确认），会出现在 app 的 "To confirm" 里，你点 Add 才会加到孩子的日程。

## 如果 Supabase 暂停了怎么办
Supabase 免费版连续 7 天没有任何访问会暂停。第 4 步装好的 Gmail 导入每 15 分钟会访问一次数据库，所以放假一个月没人打开 app 也不会暂停。

万一真的暂停了（app 打开后一直转圈或提示出错）：
1. 打开 https://supabase.com/dashboard 登录。
2. 点你的项目，页面上会有 **Restore project** 按钮，点一下。
3. 等几分钟就恢复了，数据都还在（暂停 90 天内都能恢复）。
Supabase 也会在暂停前给你发邮件提醒。
