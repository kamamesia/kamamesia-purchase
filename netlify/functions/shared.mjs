import { getStore } from '@netlify/blobs';
import { validate } from './validate.mjs';
const seed={ingredients:[],products:[]};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
export async function handle(request,store){
 try{
  if(request.method==='GET'){
   const entry=await store.getWithMetadata('catalog',{type:'json',consistency:'strong'});
   return reply({data:entry?.data??seed,etag:entry?.etag??null});
  }
  if(request.method!=='PUT')return reply({error:'Method not allowed'},405);
  const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)return reply({error:'Forbidden'},403);
  const text=await request.text();if(new TextEncoder().encode(text).length>2500000)return reply({error:'画像を含むデータが大きすぎます。画像を減らしてください。'},413);
  let body;try{body=JSON.parse(text);validate(body.data)}catch{return reply({error:'Invalid catalog'},400)}
  if(body.etag!==null&&typeof body.etag!=='string')return reply({error:'Missing revision'},400);
  for(const i of body.data.ingredients){if(i.image!==undefined&&(typeof i.image!=='string'||i.image.length>500000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(i.image)))return reply({error:'Invalid image'},400)}
  const result=await store.setJSON('catalog',body.data,body.etag===null?{onlyIfNew:true}:{onlyIfMatch:body.etag});
  if(!result.modified)return reply({error:'Conflict'},409);
  return reply({etag:result.etag});
 }catch{return reply({error:'共有保存先との通信に失敗しました'},503)}
}
export default request=>handle(request,getStore({name:'kamamesia-purchase-shared',consistency:'strong'}));
