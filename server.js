const express = require("express");
const connectDB = require("./config/database");

const app = express();

app.use(express.json());

connectDB();

const PORT = process.env.PORT || 5000;

app.listen(`server running on port ${PORT}`);




