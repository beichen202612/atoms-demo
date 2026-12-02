import Home from './Home';
export const dynamic='force-dynamic';
export default function Page(){return <Home live={Boolean(process.env.MODELSCOPE_API_KEY)}/>}
