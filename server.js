const express = require("express");
const path = require("path");
const sqlite3 = require("sqlite3");
const { open } = require("sqlite");
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const app = express();
const multer = require("multer");
const cors = require("cors");
// const upload = multer({ dest: "uploads/" });
app.use(express.json());
app.use(cors());
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname); 
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, unique + ext); 
  }
});
app.use("/uploads", express.static("uploads"));
const upload = multer({ storage });
let db = null;

const dbPath = path.join(__dirname, "oralvis.db");

const initializeDB = async () => {
  db = await open({
    filename: dbPath,
    driver: sqlite3.Database,
  });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      patient_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email TEXT UNIQUE,
      password TEXT
    );

    CREATE TABLE IF NOT EXISTS dentists (
      dentist_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email TEXT UNIQUE,
      password TEXT,
      specialization TEXT
    );

    CREATE TABLE IF NOT EXISTS checkup_requests (
      request_id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER,
      dentist_id INTEGER,
      status TEXT DEFAULT 'CREATED',
      issue TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES users(patient_id),
      FOREIGN KEY (dentist_id) REFERENCES dentists(dentist_id)
    );

    CREATE TABLE IF NOT EXISTS checkup_reports (
      report_id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (request_id) REFERENCES checkup_requests(request_id)
    );

    CREATE TABLE IF NOT EXISTS checkup_images (
      image_id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_id INTEGER,
      image_path TEXT,
      FOREIGN KEY (report_id) REFERENCES checkup_reports(report_id)

    );
  `);
};

initializeDB().then(() => {
  app.listen(5000, () => {
    console.log("OralVis backend running");
  });
});



//MIDDLEWARE FUNCTION
const middlewarefunction = (request, response, next) => {
  const authHeader = request.headers['authorization']
  let jwtToken
  if (authHeader !== undefined) {
    jwtToken = authHeader.split(' ')[1]
  }
  if (jwtToken === undefined) {
    response.status(401)
    response.send('Invalid JWT Token')
  } else {
    jwt.verify(jwtToken, 'pavan', async (error, payload) => {
      if (error) {
        response.status(401)
        response.send('Invalid JWT Token')
      } else {
         request.userId = payload.userId;
         request.role = payload.role;
         request.email = payload.email;
        next()
      }
    })
  }
}

//API1 REGISTER
app.post('/register/', async (request, response) => {
  const {name, email,password } = request.body
  if (!name || !email || !password){
    return response.status(400).json({ error: "All fields required" });
  }
  
  const searchuserquery = `select * from users where email= ?`
  const dbUser = await db.get(searchuserquery,[email])
  if (dbUser === undefined) {
    if (password.length < 6) {
     return response.status(400).json({error: 'Password is too short'})

    } else {
      const hashedPassword = await bcrypt.hash(password, 10)
      const registeruserquery = `insert into users (name,email,password) values (?,?,?)`
      await  db.run(registeruserquery,[name,email,hashedPassword])
     return response.status(201).json({message:'User created successfully'})
    }
  } else {
    return response.status(400).json({error: 'User already exists'})

  }
})

//API2 LOGIN
app.post('/login/', async (request, response) => {
  const { email, password } = request.body;

  const user = await db.get(`SELECT * FROM users WHERE email=?`, [email]);

  if (user) {
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return response.status(400).json({ error: "Invalid password" });

    const jwtToken = jwt.sign(
      { email, userId: user.patient_id, role: "patient" },
      "pavan"
    );

    return response.send({ jwtToken, role: "patient",user });
  }

  // Try dentist
  const dentist = await db.get(`SELECT * FROM dentists WHERE email=?`, [email]);

  if (dentist) {
    const isMatch = await bcrypt.compare(password, dentist.password);
    if (!isMatch) response.status(400).json({ error: "Invalid password" });

    const jwtToken = jwt.sign(
      { email, userId: dentist.dentist_id, role: "dentist" },
      "pavan"
    );

    return response.send({ jwtToken, role: "dentist",dentist });
  }

  // Nobody matched
  return response.status(400).json({ error: "Invalid user" });
});

//API3 
app.get('/dentists/',middlewarefunction,async (request,response)=>{
  const getDentistsquery = `SELECT dentist_id, name, specialization FROM dentists;`
  const getDentists= await db.all(getDentistsquery)
  response.json({getDentists})
})

//API4
app.post('/patient/checkuprequest/',middlewarefunction,async (request,response)=>{
  const {dentist_id,issue} = request.body
  const {role,userId} = request
  if(role!=='patient'){
    return response.status(403).send("Unauthorised Access")
  }
  else{
    const postcheckuprequestquery=`
    INSERT INTO checkup_requests (patient_id, dentist_id, issue) VALUES (?,?,?)`
    const postcheckuprequest=await db.run(postcheckuprequestquery,[userId,dentist_id,issue])
    response.status(200)
    response.send("Checkup Request Success")
  }
})

//API5
app.get('/patient/checkupreport/',middlewarefunction,async(request,response)=>{
  const {role,userId} = request
  if(role!=='patient'){
    return response.status(403).send("Unauthorised Access")
  }
  else{
    const getcheckupreportsquery=`
    SELECT r.report_id,r.request_id,r.note,r.created_at FROM checkup_reports r JOIN checkup_requests q ON r.request_id=q.request_id
    WHERE q.patient_id=? ORDER BY r.created_at DESC`
    const getcheckupreports=await db.all(getcheckupreportsquery,[userId])
    response.status(200)
    response.json({getcheckupreports})
  }
})

//API6
app.get('/dentist/checkuprequests/',middlewarefunction,async(request,response)=>{
  const {role,userId} = request
  if(role!=='dentist'){
    return response.status(403).send("Unauthorised Access")
  }
  else{
    const getcheckupreportstodentistquery=`SELECT 
    q.request_id,u.name AS patient_name,q.patient_id,q.dentist_id,q.status,q.issue,q.created_at FROM checkup_requests q JOIN users u ON q.patient_id = u.patient_id WHERE q.dentist_id=? ORDER BY q.created_at ASC`
    const getcheckupreportstodentist=await db.all(getcheckupreportstodentistquery,[userId])
    response.status(200)
    response.json({getcheckupreportstodentist})
  }
})

//API7
app.post('/dentist/checkupreport/',middlewarefunction,async (request,response)=>{
  const {role,userId} = request
  const {request_id,note} = request.body
  if(role!=='dentist'){
    return response.status(403).send("Unauthorised Access")
  }
  const verifyownershipquery=`SELECT request_id FROM checkup_requests WHERE 
  request_id= ? AND dentist_id = ?`
  const verifyownership=await db.get(verifyownershipquery,[request_id,userId])
  if(!verifyownership){
    return response.status(403).send("Not your checkup request");
  }

  const postcheckupreportsquery=`
  INSERT INTO checkup_reports (request_id,note) 
  VALUES (?,?)
  `
  const postcheckupreports=await db.run(postcheckupreportsquery,[request_id,note])
  response.status(200)
  response.json({ report_id: postcheckupreports.lastID });
})

//API8
app.post(
  "/dentist/checkupimages/:reportId/",
  middlewarefunction,
  upload.array("image", 10),  // max 10 images
  async (request, response) => {
    const { role, userId } = request;
    const { reportId } = request.params;

    if (role !== "dentist") return response.status(403).send("Unauthorized");

    const verify = await db.get(
      `SELECT q.request_id FROM checkup_reports r
       JOIN checkup_requests q ON r.request_id = q.request_id
       WHERE r.report_id = ? AND q.dentist_id = ?`,
      [reportId, userId]
    );

    if (!verify) return response.status(403).send("Not your report");

    for (let file of request.files) {
      await db.run(
        `INSERT INTO checkup_images (report_id,image_path) VALUES (?,?)`,
        [reportId, file.path.replace(/\\/g, "/")]
      );
    }
    response.json({ message: "Images uploaded successfully" });
  }
);

//API9
app.get('/patient/checkupimages/:reportId/',middlewarefunction,async(request,response)=>{
  const {role,userId} = request
  const {reportId} = request.params
  if(role!=='patient'){
    return response.status(403).send("Unauthorised Access")
  }
   const verifyQuery = `
    SELECT r.report_id FROM checkup_reports r
    JOIN checkup_requests q
      ON r.request_id = q.request_id
    WHERE r.report_id = ? AND q.patient_id = ?;
  `;

  const valid = await db.get(verifyQuery, [reportId, userId]);

  if (!valid) {
    return response.status(403).send("Not your report");
  }
  const imagesQuery = `
    SELECT image_id, image_path
    FROM checkup_images
    WHERE report_id = ?;
  `;

  const images = await db.all(imagesQuery, [reportId]);
  response.json({images});
})