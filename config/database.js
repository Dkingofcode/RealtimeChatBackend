const mongoose = require("mongoose");



const connectDB = async () => {
   try{
    await mongoose.connect(process.env.MONGO_URI, {
           useNewUrlParser: true,
           useUnifiedTopology: true,
        })
         console.log("MongoDB connected");
        }catch(error) { 
          console.log("MongoDB connection error:", error.message);
}
}

module.exports = connectDB;




// thenables
// mongoose.connect(process.env.MONGO_URI, {
//            useNewUrlParser: true,
//            useUnifiedTopology: true,
//         }).then(() => console.log("MongoDB connected"))
//         .catch(() => console.log("MongoDB connection error:", err));
