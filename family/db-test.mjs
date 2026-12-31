// D1-adaptér pouze pro lokální testy; produkční Worker používá stávající env.DB.
import {DatabaseSync} from 'node:sqlite'
export function dbForTests(){
 const db=new DatabaseSync(':memory:')
 function stmt(sql,args=[]){return {bind:(...v)=>stmt(sql,v),async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}}}}
 return {prepare:stmt,async batch(list){db.exec('BEGIN');try{const results=[];for(const s of list)results.push(await s.run());db.exec('COMMIT');return results}catch(e){db.exec('ROLLBACK');throw e}},close:()=>db.close()}
}
