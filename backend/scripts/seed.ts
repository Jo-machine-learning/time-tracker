import { createClient } from '@supabase/supabase-js';
import 'dotenv/config';
const url=process.env['SUPABASE_URL'];const key=process.env['SUPABASE_SECRET_KEY'];if(!url||!key)throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required');
if(process.env['NODE_ENV']==='production'||process.env['APP_ENV']==='production')throw new Error('The demo seed script is disabled in production.');
const password=process.env['SEED_PASSWORD'];if(!password)throw new Error('SEED_PASSWORD is required; no default seed password is allowed.');
if(password.length<12||!/[A-Za-z]/u.test(password)||!/[0-9]/u.test(password))throw new Error('SEED_PASSWORD must be at least 12 characters and include letters and numbers.');
const client=createClient(url,key,{auth:{persistSession:false}});
const people=[['Admin User','admin@timetracker.test','admin'],['Mona Manager','manager@timetracker.test','manager'],['Ahmed Hassan','employee@timetracker.test','employee'],['Sara Ali','sara@timetracker.test','employee'],['Omar Khaled','omar@timetracker.test','employee'],['Nour Ibrahim','nour@timetracker.test','employee'],['Youssef Adel','youssef@timetracker.test','employee']] as const;
let created=0;for(const [name,email,role] of people){let userId:string|undefined;const listed=await client.auth.admin.listUsers({page:1,perPage:1000});if(listed.error)throw listed.error;userId=listed.data.users.find((user)=>user.email===email)?.id;if(!userId){const result=await client.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{name}});if(result.error)throw result.error;userId=result.data.user.id;created+=1}const profile=await client.from('profiles').update({name,role,weekly_target_hours:name==='Nour Ibrahim'?32:40}).eq('id',userId);if(profile.error)throw profile.error;}
process.stdout.write(`Seeded ${people.length} users (${created} newly created); accounts use SEED_PASSWORD.\n`);
