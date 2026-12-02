import {notFound} from 'next/navigation';
import {transaction} from '../../../lib/db.mjs';
import Published from './Published';
export const dynamic='force-dynamic';
export default async function Page({params}){
  const {slug}=await params;
  if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(slug))notFound();
  const [snapshot]=await transaction(q=>q('select revision,html,seed from atoms_publications where slug=$1',[slug]));
  if(!snapshot)notFound();
  return <Published key={snapshot.revision} snapshot={snapshot}/>;
}
