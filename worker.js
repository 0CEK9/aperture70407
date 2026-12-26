import page from './index.html'
export default {
 async fetch(req,env){
  const path=new URL(req.url).pathname, method=req.method
  const json=(data,status=200)=>Response.json(data,{status})
  if(path==='/') return new Response(page,{headers:{'Content-Type':'text/html;charset=utf-8'}})
  if(path==='/api/partner' && method==='GET'){
   try{
    const response=await (env.PARTNER.startsWith('http://localhost') ? fetch : env.SHOP.fetch.bind(env.SHOP))(env.PARTNER+'/api/products',{signal:AbortSignal.timeout(3500)})
    const items=await response.json()
    if(!response.ok||!Array.isArray(items)||items.some(p=>typeof p?.name!=='string'||!Number.isInteger(p.price))) throw Error()
    return json(items)
   }catch{return json({error:'Partner unavailable'},503)}
  }
  const route=path.match(/^\/api\/products(?:\/(\d+))?$/)
  const missing=()=>json({error:'Product not found'},404)
  if(!route)return missing()
  const id=route[1]
  const sql=(q,...args)=>env.DB.prepare(q).bind(...args)
  if(method==='GET'&&!id)return json((await env.DB.prepare('SELECT * FROM products ORDER BY id').all()).results)
  if(id){
   const item=await sql('SELECT * FROM products WHERE id=?',id).first()
   if(!item)return missing()
   if(method==='GET')return json(item)
  }
  if(!['POST','PUT','DELETE'].includes(method)||Boolean(id)===(method==='POST'))return json({error:'Method not allowed'},405)
  if(!env.ADMIN_KEY||req.headers.get('Authorization')!=='Bearer '+env.ADMIN_KEY)return json({error:'Enter the shop admin key'},401)
  if(method==='DELETE'){
   await sql('DELETE FROM products WHERE id=?',id).run()
   return new Response(null,{status:204})
  }
  const data=await req.json().catch(()=>null)
  const name=typeof data?.name==='string'?data.name.trim():'',price=data?.price
  if(!name||name.length>60||!Number.isInteger(price)||price<1||price>99999)return json({error:'Use a name and a whole PLN price between 1 and 99999'},400)
  return id?json(await sql('UPDATE products SET name=?,price=? WHERE id=? RETURNING *',name,price,id).first()):
   json(await sql('INSERT INTO products(name,price) VALUES(?,?) RETURNING *',name,price).first(),201)
 }
}

