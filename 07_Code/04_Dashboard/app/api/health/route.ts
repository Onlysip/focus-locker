export async function GET(){return Response.json({ok:true,service:"adaptive-focus-locker",time:new Date().toISOString(),demoMode:process.env.NEXT_PUBLIC_DEMO_MODE!=="false"})}
