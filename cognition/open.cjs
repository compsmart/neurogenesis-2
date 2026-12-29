'use strict';
const {Mind}=require('../web/v9/mind');
module.exports=options=>Mind.open(require('../web/bio8.json'),require('../web/brain'),require('../web/lobe.json')[0],options);
