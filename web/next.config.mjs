export default {
  distDir:process.env.BRIEF_BUILD || '.next',devIndicators:false,experimental:{cpus:2},
  async rewrites(){
    return ['extract','questions','reply','forks','changes','privacy'].map(path=>({
      source:'/api/'+path,destination:(process.env.BRIEFREADY_API || 'http://127.0.0.1:8016')+'/'+path
    }))
  }
}
