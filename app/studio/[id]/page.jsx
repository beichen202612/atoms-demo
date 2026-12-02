import Studio from '../../Studio';
export default async function Page({params}){return <Studio id={(await params).id} live={Boolean(process.env.MODELSCOPE_API_KEY)}/>}
