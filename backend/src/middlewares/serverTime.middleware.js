const serverTime = (req, res, next) => {
    req.serverTime = new Date();
    next();
  };
  
  export default serverTime;
  