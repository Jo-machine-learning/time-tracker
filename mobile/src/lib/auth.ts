import { useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
const KEY='time-tracker-session';
export interface Session { readonly access_token:string; readonly refresh_token:string; readonly expires_at:number; }
export function useAuth(){const [session,setSession]=useState<Session|null>(null);const [ready,setReady]=useState(false);useEffect(()=>{void SecureStore.getItemAsync(KEY).then((value)=>{if(value){try{setSession(JSON.parse(value) as Session)}catch{void SecureStore.deleteItemAsync(KEY)}}}).finally(()=>setReady(true))},[]);async function save(value:Session){await SecureStore.setItemAsync(KEY,JSON.stringify(value));setSession(value)}async function clear(){await SecureStore.deleteItemAsync(KEY);setSession(null)}return {session,ready,save,clear}}
