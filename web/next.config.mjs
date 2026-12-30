const portable=process.env.BRIEFREADY_EXPORT==='1'
export default {
  ...(portable?{output:'export',distDir:'out'}:{distDir:process.env.BRIEF_BUILD || '.next'}),devIndicators:false,experimental:{cpus:2},
  ...(portable?{}:{async rewrites(){
    return ['extract','questions','reply','forks','changes','privacy','portal','client','backup','pdf','quote'].map(path=>({
      source:'/api/'+path,destination:(process.env.BRIEFREADY_API || 'http://127.0.0.1:8016')+'/'+path
    }))
  }})
}
