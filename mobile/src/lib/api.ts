import { z } from 'zod';
import type { Session } from './auth';
const base=process.env.EXPO_PUBLIC_API_BASE_URL??'';
export class ApiError extends Error { constructor(public readonly statusCode:number,message:string){super(message)} }
export async function api<T>(path:string,token?:string,init:RequestInit={}):Promise<T>{if(!base)throw new ApiError(0,'API server address is not configured');const response=await fetch(`${base}${path}`,{...init,headers:{'content-type':'application/json',...(token?{authorization:`Bearer ${token}`}:{}) ,...init.headers}});const value:unknown=await response.json();if(!response.ok){const shape=z.object({message:z.string().optional()}).safeParse(value);throw new ApiError(response.status,shape.success?shape.data.message??'Request failed':'Request failed')}return value as T}
export async function refreshSession(session:Session):Promise<Session>{return api<Session>('/auth/refresh',undefined,{method:'POST',body:JSON.stringify({refresh_token:session.refresh_token})})}

