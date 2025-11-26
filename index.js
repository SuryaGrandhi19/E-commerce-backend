
const port = 4000;
const express = require("express");
const app = express();
const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');
const cors = require('cors');
const fs = require('fs');
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs"); // ⭐ Added for password hashing

app.use(express.json());
app.use(cors());

// Ensure upload folder exists
const uploadDir = './upload/images';
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// DB CONNECTION
mongoose.connect("mongodb+srv://Murali:Murali119@cluster0.bobt2wf.mongodb.net/E-commerce")
    .then(() => console.log("MongoDB Connected"))
    .catch(err => console.log(err));

// API TEST ROUTE
app.get("/", (req, res) => {
    res.send("Express App is Running");
});

// Multer Storage Engine
const storage = multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => {
        cb(null, `${file.fieldname}_${Date.now()}${path.extname(file.originalname)}`);
    }
});

const upload = multer({ storage: storage });
app.use('/images', express.static('upload/images'));

// Image Upload
app.post("/upload", upload.single('product'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ success: 0, message: "No file uploaded" });
    }
    res.json({
        success: 1,
        imageurl: `https://e-commerce-backend-jwbc.onrender.com/images/${req.file.filename}`
    });
});

// Product Schema
const Product = mongoose.model("Product", {
    id: Number,
    name: String,
    image: String,
    category: String,
    new_price: Number,
    old_price: Number,
    date: { type: Date, default: Date.now },
    available: { type: Boolean, default: true },
});

// Add Product
app.post('/addproduct', async (req, res) => {
    let products = await Product.find({});
    let id = products.length > 0 ? products[products.length - 1].id + 1 : 1;

    try {
        const product = new Product({
            id,
            name: req.body.name,
            image: req.body.image,
            category: req.body.category,
            new_price: req.body.new_price,
            old_price: req.body.old_price
        });

        await product.save();

        res.json({ success: true, product });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

// Delete Product
app.post('/removeproduct', async (req, res) => {
    try {
        await Product.findOneAndDelete({ id: req.body.id });
        res.json({ success: true, message: "Product deleted successfully" });
    } catch (error) {
        res.status(400).json({ success: false, error: error.message });
    }
});

// Get All Products
app.get("/allproducts", async (req, res) => {
    let products = await Product.find({});
    res.send(products);
});

// User Schema
const Users = mongoose.model('Users', {
    name: String,
    email: { type: String, unique: true },
    password: String,
    cartData: Object,
    date: { type: Date, default: Date.now }
});

// SIGNUP API
app.post('/signup', async (req, res) => {
    let check = await Users.findOne({ email: req.body.email });
    if (check) {
        return res.status(400).json({ success: false, errors: "User Exist With Same EmailId" });
    }

    let cart = {};
    for (let i = 0; i < 300; i++) cart[i] = 0;

    // ⭐ HASH THE PASSWORD
    const salt = await bcrypt.genSalt(10);
    const secPass = await bcrypt.hash(req.body.password, salt);

    const user = new Users({
        name: req.body.username,
        email: req.body.email,
        password: secPass, // ⭐ store hashed password
        cartData: cart
    });

    await user.save();

    const data = { user: { id: user.id } };
    const token = jwt.sign(data, "secret_ecom");

    res.json({ success: true, token });
});

// LOGIN API
app.post('/login', async (req, res) => {
    let user = await Users.findOne({ email: req.body.email });

    if (!user) {
        return res.json({ success: false, errors: "Wrong EmailId" });
    }

    // ⭐ CHECK HASHED PASSWORD
    const passCompare = await bcrypt.compare(req.body.password, user.password);

    if (!passCompare) {
        return res.json({ success: false, errors: "Wrong Password" });
    }

    const data = { user: { id: user.id } };
    const token = jwt.sign(data, 'secret_ecom');

    res.json({ success: true, token });
});

// New Collection
app.get('/newcollections', async (req, res) => {
    let products = await Product.find({});
    let newcollection = products.slice(1, 36);
    res.send(newcollection);
});

// Popular Women
app.get('/popularwomen', async (req, res) => {
    let products = await Product.find({ category: "women" });
    res.send(products.slice(0, 4));
});


//popular Men
app.get('/popularmen', async (req, res) => {
    let products = await Product.find({ category: "men" });
    res.send(products.slice(0,4));
});



// Middleware
const fetchUser = (req, res, next) => {
    const token = req.header('auth-token');
    if (!token) return res.status(401).send({ errors: "Please Use Valid Token" });

    try {
        const data = jwt.verify(token, 'secret_ecom');
        req.user = data.user;
        next();
    } catch (error) {
        res.status(401).send({ errors: "Please Use A Valid Token" });
    }
};

// Add to cart
app.post('/addtocart', fetchUser, async (req, res) => {
    let userData = await Users.findOne({ _id: req.user.id });
    userData.cartData[req.body.itemId] =
        (userData.cartData[req.body.itemId] || 0) + 1;

    await Users.findOneAndUpdate(
        { _id: req.user.id },
        { cartData: userData.cartData }
    );

    res.send("Added");
});

// Remove from cart
app.post('/removefromcart', fetchUser, async (req, res) => {
    let userData = await Users.findOne({ _id: req.user.id });

    if (userData.cartData[req.body.itemId] > 0)
        userData.cartData[req.body.itemId]--;

    await Users.findOneAndUpdate(
        { _id: req.user.id },
        { cartData: userData.cartData }
    );

    res.send("Removed");
});

// Get Cart
app.post('/getcart', fetchUser, async (req, res) => {
    let userData = await Users.findOne({ _id: req.user.id });
    res.json(userData.cartData);
});

// Start Server
app.listen(port, () => {
    console.log("Server Running on port " + port);
});



// const port = 4000;
// const express = require("express");
// const app = express();
// const mongoose = require('mongoose');
// const multer = require('multer');
// const path = require('path');
// const cors = require('cors');
// const fs = require('fs');
// const jwt = require("jsonwebtoken"); // <-- fixed here
// const { error } = require("console");

// app.use(express.json());
// app.use(cors());

// // Ensure upload folder exists
// const uploadDir = './upload/images';
// if (!fs.existsSync(uploadDir)) {
//     fs.mkdirSync(uploadDir, { recursive: true });
// }

// // DB CONNECTION
// mongoose.connect("mongodb+srv://Murali:Murali119@cluster0.bobt2wf.mongodb.net/E-commerce")
//     .then(() => console.log("MongoDB Connected"))
//     .catch(err => console.log(err));

// // API TEST ROUTE
// app.get("/", (req, res) => {
//     res.send("Express App is Running");
// });

// // Multer Storage Engine
// const storage = multer.diskStorage({
//     destination: uploadDir,
//     filename: (req, file, cb) => {
//         cb(null, `${file.fieldname}_${Date.now()}${path.extname(file.originalname)}`);
//     }
// });

// const upload = multer({ storage: storage });

// // Serve images statically
// app.use('/images', express.static('upload/images'));

// // Image Upload API
// app.post("/upload", upload.single('product'), (req, res) => {
//     if (!req.file) {
//         return res.status(400).json({ success: 0, message: "No file uploaded" });
//     }
//     res.json({
//         success: 1,
//         imageurl: `http://localhost:${port}/images/${req.file.filename}`
//     });
// });

// // Product Schema
// const Product = mongoose.model("Product", {
//     id: { type: Number, required: true },
//     name: { type: String, required: true },
//     image: { type: String, required: true },
//     category: { type: String, required: true },
//     new_price: { type: Number, required: true },
//     old_price: { type: Number, required: true },
//     date: { type: Date, default: Date.now },
//     available: { type: Boolean, default: true },
// });

// // Add Product API
// app.post('/addproduct', async (req, res) => {
//     let products = await Product.find({});
//     let id = products.length > 0 ? products[products.length - 1].id + 1 : 1;

//     try {
//         const product = new Product({
//             id: id,
//             name: req.body.name,
//             image: req.body.image,
//             category: req.body.category,
//             new_price: req.body.new_price,
//             old_price: req.body.old_price
//         });

//         await product.save();

//         res.json({
//             success: true,
//             message: "Product saved successfully",
//             product: product
//         });
//     } catch (err) {
//         console.error(err);
//         res.status(400).json({ success: false, error: err.message });
//     }
// });

// // Other APIs
// app.post('/removeproduct', async (req, res) => {
//     try {
//         await Product.findOneAndDelete({ id: req.body.id });
//         res.json({ success: true, message: "Product deleted successfully" });
//     } catch (error) {
//         res.status(400).json({ success: false, error: error.message });
//     }
// });

// app.get("/allproducts", async (req, res) => {
//     let products = await Product.find({});
//     res.send(products);
// });

// // User Schema
// const Users = mongoose.model('Users', {
//     name: { type: String },
//     email: { type: String, unique: true },
//     password: { type: String },
//     cartData: { type: Object },
//     date: { type: Date, default: Date.now }
// });

// // Signup API
// app.post('/signup', async (req, res) => {
//     let check = await Users.findOne({ email: req.body.email });
//     if (check) {
//         return res.status(400).json({ success: false, errors: "User Exist With Same EmailId" });
//     }

//     let cart = {};
//     for (let i = 0; i < 300; i++) cart[i] = 0;

//     const user = new Users({
//         name: req.body.username,
//         email: req.body.email,
//         password: req.body.password,
//         cartData: cart
//     });

//     await user.save();

//     const data = { user: { id: user.id } };

//     const token = jwt.sign(data, "secret_ecom"); // <-- now works
//     res.json({ success: true, token });
// });


// //creating endpoint for user login

// app.post('/login',async(req,res)=>{
//     let user=await Users.findOne({email:req.body.email});
//     if(user){
//         const passCompare=req.body.password === user.password;
//         if(passCompare){
//             const data={
//                 user:{
//                     id:user.id
//                 }
//             }
//             const token=jwt.sign(data,'secret_ecom');
//             res.json({success:true,token});
//         }
//         else{
//             res.json({success:false,errors:"Wrong Password"});
//         }
//     }
//     else{
//         res.json({success:false,errors:"Wrong EmailId"});
//     }
// })


// //creating endpoint for newcollection data

// app.get('/newcollections', async (req, res) => {
//     let products = await Product.find({});  

//     let newcollection = products.slice(1,36); 

//     console.log("New Collection Fetched");
//     res.send(newcollection);
// });

// //popular in women section

// app.get('/popularwomen',async(req,res)=>{
//     let products=await Product.find({category:"women"});
//     let popularwomen=products.slice(0,4);
//     console.log("Fetched");
//     res.send(popularwomen);
    
// })




// // Middleware to fetch user
// const fetchUser = (req, res, next) => {
//     const token = req.header('auth-token');
//     if (!token) {
//         return res.status(401).send({ errors: "Please Use Valid Token" });
//     }

//     try {
//         const data = jwt.verify(token, 'secret_ecom');
//         req.user = data.user;
//         next();
//     } catch (error) {
//         res.status(401).send({ errors: "Please Use A Valid Token" });
//     }
// };

// // Add to Cart API
// app.post('/addtocart', fetchUser, async (req, res) => {
//     let userData = await Users.findOne({ _id: req.user.id });
//     console.log("Added",req.body.itemId);
//     userData.cartData[req.body.itemId] =
//         (userData.cartData[req.body.itemId] || 0) + 1;

//     await Users.findOneAndUpdate(
//         { _id: req.user.id },
//         { cartData: userData.cartData }
//     );

//     res.send("Added");
// });


// //creating endpoint to remove product from cart data
// app.post('/removefromcart',fetchUser,async(req,res)=>{
//     let userData = await Users.findOne({ _id: req.user.id });
//     console.log("removed",req.body.itemId);
    
//     if(userData.cartData[req.body.itemId]>0)
//     userData.cartData[req.body.itemId] =
//         (userData.cartData[req.body.itemId] || 0) - 1;

//     await Users.findOneAndUpdate(
//         { _id: req.user.id },
//         { cartData: userData.cartData }
//     );

//     res.send("Removed");
// })


// //creating cart data

// app.post('/getcart',fetchUser,async(req,res)=>{
//   console.log("Get Cart");
//   let userData=await Users.findOne({_id:req.user.id});
//   res.json(userData.cartData);
    
// })

// // Start Server
// app.listen(port, () => {
//     console.log("Server Running on port " + port);
// });