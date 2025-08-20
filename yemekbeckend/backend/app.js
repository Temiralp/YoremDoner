const express = require('express');
const app = express();

// Uploads dizinini statik olarak sun
app.use('/uploads', express.static('uploads'));

// ... existing code ... 