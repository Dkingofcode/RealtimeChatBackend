const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/auth.routes");
const http = require('http');
const socketIo = require('socket.io');
const redis = require('redis');
const server = http.createServer(app);
const io = socketIo(server);

const app = express();

app.use(cors({
  origin: "http://localhost:5173", // or 5173 if Vite
  credentials: true,
}));


// Redis client for pub/sub
const redisClient = redis.createClient();



app.get('/', (req, res) => {
  res.send('Payment Service is running');
})

// WebSocket connection
io.on('connection', (socket) => {
  console.log('New client connected');

  // Handle incoming messages
  socket.on('sendMessage', (message) => {
    // save the message to the database and broadcast it to other clients
    // For now, just broadcast the message
    io.emit('newMessage', message);
  });

  
socket.on('joinRoom', (room) => {
  socket.join(room);
  console.log(`User joined room: ${room}`);
});

// Sending message to a specific room
socket.on('sendMessageToRoom', (room, message) => {
  // Save the message and then broadcast it
  io.to(room).emit('newMessage', message);
})


  socket.on('disconnect', () => {
     console.log('Client disconnected');
  });
});


io.use(async (socket, next) => {
  const token = socket.handshake.query.token;

  try{
    const decoded = jwt.verify(token, process.env.SECRET_KEY);
  socket.userId = decoded.userId;
  next();
  }catch(error){
    next(new Error('Authentication error'));
  }
});



app.use("/api/auth", authRoutes);

module.exports = app;
