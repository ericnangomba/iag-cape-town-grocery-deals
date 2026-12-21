import {pathToFileURL} from 'node:url';
import {getMigrations} from 'better-auth/db/migration';
import {config,connect} from './auth.ts';
export async function migrate(ctx:ReturnType<typeof connect>){
 const client=await ctx.pool.connect();
 try {
  await client.query('SELECT pg_advisory_lock($1)',[7203621]);
  const migration=await getMigrations(ctx.options);
  await migration.runMigrations();
  await client.query(`CREATE TABLE IF NOT EXISTS iag_household (
    user_id text PRIMARY KEY REFERENCES iag_auth_user(id) ON DELETE CASCADE,
    household jsonb NOT NULL CHECK (jsonb_typeof(household)='object'),
    revision integer NOT NULL CHECK(revision>0),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);
 }finally{await client.query('SELECT pg_advisory_unlock($1)',[7203621]).catch(()=>{});client.release();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
 const ctx=connect(config({...process.env,DATABASE_URL:process.env.MIGRATION_DATABASE_URL??process.env.DATABASE_URL}));
 try{await migrate(ctx);console.log('Account schema ready.');}finally{await ctx.pool.end();}
}
