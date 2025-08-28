import express from "express";
import cors from "cors";
import { SerialPort } from "serialport";

const app = express();
app.use(cors());
app.use(express.json());

// Podesi svoj serijski port ovde (npr. COM1 na Windows ili /dev/ttyUSB0 na Linuxu)
const serialPath = "COM2"; // promeni prema svom adapteru
const baudRate = 9600;

// Otvori port
const port = new SerialPort({ path: serialPath, baudRate: baudRate }, (err) => {
  if (err) {
    console.error("Greška pri otvaranju porta:", err.message);
  } else {
    console.log(`Serijski port otvoren: ${serialPath}`);
  }
});

let currentDisplayTimeout = null;
let isDisplaying = false;

app.post("/send", async (req, res) => {
  const { message } = req.body;

  if (!message) {
    return res.status(400).json({ error: "Nedostaje poruka" });
  }

  try {
    // Clear any existing display loop
    if (currentDisplayTimeout) {
      clearTimeout(currentDisplayTimeout);
      currentDisplayTimeout = null;
    }
    isDisplaying = false; // Signal to stop the current loop

    // Add 5 spaces at the start, convert to uppercase
    const paddedStart = " ".repeat(5) + message.toUpperCase();

    // Add 10 spaces at the end for scroll effect
    const fullMsg = paddedStart.padEnd(paddedStart.length + 10, " ");

    // Function to display message chunk by chunk
    const displayMessage = async () => {
      isDisplaying = true;
      const startTime = Date.now();
      const duration = 60 * 1000; // 60 seconds in milliseconds

      while (Date.now() - startTime < duration && isDisplaying) {
        for (let i = 0; i <= fullMsg.length - 10 && isDisplaying; i++) {
          const chunk = fullMsg.slice(i, i + 10);
          const formattedChunk = `S${chunk}\r\n`;

          // Write to port
          await new Promise((resolve, reject) => {
            port.write(formattedChunk, (err) => {
              if (err) {
                console.error("Greška pri pisanju na port:", err);
                reject(err);
              } else {
                resolve();
              }
            });
          });

          // Wait 300ms between chunks
          await new Promise((resolve) => {
            currentDisplayTimeout = setTimeout(resolve, 300);
          });
        }
      }
      isDisplaying = false;
      currentDisplayTimeout = null;
    };

    // Start displaying the message in the background
    displayMessage().catch((err) => {
      console.error("Greška pri slanju poruke:", err);
    });

    // Respond immediately
    res.json({ success: true, message: "Poruka poslata" });
  } catch (err) {
    console.error("Greška pri slanju poruke:", err);
    res.status(500).json({ error: "Greška pri slanju poruke" });
  }
});

// Pokretanje servera
const PORT = 5001;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Backend radi na http://localhost:${PORT}`);
});
