# 🏥 SmartQueue: Hospital Queue Management

**Less Waiting. Better Care.** A student hackathon prototype that helps patients track their turn and helps hospital teams manage patient flow.

## 🎯 Problem
Long physical queues in hospitals cause overcrowding, stress and extra manual work for staff.

## ✨ Features
- OPD token registration with name, department and mobile number
- Five departments: General Medicine, Cardiology, Orthopaedics, Paediatrics, Dermatology
- Now serving, people ahead and estimated wait (about 5 minutes per patient)
- On-screen alert when your turn is near or called
- Staff login, "Call next patient" and department queue overview

## 🛠️ Built with
HTML, CSS and JavaScript. Data is stored in the browser (localStorage).

## ▶️ How to run
Download the files into one folder and open `index.html` in a browser.

### Try it
1. On the **Patient** tab, register with a made-up name and number.
2. Open **Staff dashboard** and create an account using the access code `HOSPITAL2026`.
3. Select the same department and click **Call next patient** until your token is called.

## 📁 Files
- `index.html`: page structure
- `style.css`: design
- `app.js`: queue and login logic
- `README.md`: this file

## ⚠️ Limitations
- Demo only, with sample data. Not connected to any real hospital or SMS service.
- Each device has its own separate queue.
- The staff login runs entirely in the browser and is not real security.
- It does not perform medical triage. Urgent cases must be assessed by hospital staff.

## 🚀 Future enhancements
- Shared online database for real-time updates across devices
- Secure server-side staff login
- SMS and WhatsApp notifications
- Doctor availability tracking
- Mobile app
