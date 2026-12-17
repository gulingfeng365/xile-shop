// Former local four-stop service; ticket history is intentionally left in D1.
export default {
 fetch(request) {
  const path = new URL(request.url).pathname;
  const retired = path === "/api/world/transit" || path === "/api/world/transit/";
  const reply = retired ? {error:"旧版四站服务已下线。",code:"legacy-four-stop-retired"} : {error:"未找到。"};
  return new Response(request.method === "HEAD" ? null : JSON.stringify(reply), {
   status: retired ? 410 : 404,
   headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}
  });
 }
};
