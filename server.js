import express from "express";
import cors from "cors";
import net from "net";

const app = express();
app.use(cors());
app.use(express.json());

// IP i port Moxa uređaja
const MOXA_HOST = "10.21.59.26";
const MOXA_PORT = 4001;

let currentDisplayTimeout = null;
let isDisplaying = false;

app.post("/send", async (req, res) => {
  const { message } = req.body;

  if (!message) {
    return res.status(400).json({ error: "Nedostaje poruka" });
  }

  try {
    // Zaustavi postojeći prikaz
    if (currentDisplayTimeout) {
      clearTimeout(currentDisplayTimeout);
      currentDisplayTimeout = null;
    }
    isDisplaying = false;

    // Priprema poruke
    const paddedStart = " ".repeat(5) + message.toUpperCase();
    const fullMsg = paddedStart.padEnd(paddedStart.length + 10, " ");

    // Funkcija za slanje poruke segment po segment
    const displayMessage = async () => {
      isDisplaying = true;
      const startTime = Date.now();
      const duration = 60 * 1000; // 60 sekundi

      // Otvori TCP konekciju ka Moxi
      const client = new net.Socket();

      client.connect(MOXA_PORT, MOXA_HOST, () => {
        console.log(`Povezano na Moxa ${MOXA_HOST}:${MOXA_PORT}`);
      });

      client.on("error", (err) => {
        console.error("Greška pri povezivanju sa Moxa:", err);
        isDisplaying = false;
      });

      while (Date.now() - startTime < duration && isDisplaying) {
        for (let i = 0; i <= fullMsg.length - 10 && isDisplaying; i++) {
          const chunk = fullMsg.slice(i, i + 10);
          const formattedChunk = `S${chunk}\r\n`;

          // Šalji na TCP socket
          client.write(formattedChunk, (err) => {
            if (err) {
              console.error("Greška pri slanju:", err);
            }
          });

          // Pauza 300ms
          await new Promise((resolve) => {
            currentDisplayTimeout = setTimeout(resolve, 300);
          });
        }
      }

      client.end();
      isDisplaying = false;
      currentDisplayTimeout = null;
    };

    displayMessage().catch((err) => {
      console.error("Greška pri slanju poruke:", err);
    });

    res.json({ success: true, message: "Poruka poslata" });
  } catch (err) {
    console.error("Greška pri slanju poruke:", err);
    res.status(500).json({ error: "Greška pri slanju poruke" });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Backend radi na http://localhost:${PORT}`);
});
