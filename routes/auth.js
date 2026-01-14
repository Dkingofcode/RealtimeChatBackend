const express = require('express');
const { registerUser, userlogin } = require("../controllers/auth");
const router = express.Router();



router.post("/register", registerUser);
router.post("/login", loginUser);


module.exports = router;