const { Client, LocalAuth } = require('whatsapp-web.js');
const TelegramBot = require('node-telegram-bot-api');
const QRCode = require('qrcode');

const telegramToken = '8593114625:AAEF_ZpuWTYHTIqa7sCvjqsgJCz2WfOjmck';

const bot = new TelegramBot(telegramToken, { polling: true });

let client = null;
let isReady = false;
let lastGroup = null;

let userState = {}; // conversation state store

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

console.log("Bot Started...");

// ================= MENU =================
bot.onText(/\/menu/, (msg) => {
    bot.sendMessage(msg.chat.id,
        "Commands:\n\n/connect\n/creategroup\n/add Number"
    );
});

// ================= CONNECT =================
bot.onText(/\/connect/, (msg) => {

    if (client) {
        bot.sendMessage(msg.chat.id, "Already connected or connecting...");
        return;
    }

    client = new Client({
        authStrategy: new LocalAuth(),
        puppeteer: {
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        }
    });

    client.on('qr', async (qr) => {
        const qrImage = await QRCode.toBuffer(qr);
        bot.sendPhoto(msg.chat.id, qrImage, { caption: "Scan QR with WhatsApp" });
    });

    client.on('ready', () => {
        isReady = true;
        bot.sendMessage(msg.chat.id, "WhatsApp Connected Successfully!");
    });

    client.initialize();
});

// ================= CREATE GROUP START =================
bot.onText(/\/creategroup/, (msg) => {

    if (!isReady) {
        bot.sendMessage(msg.chat.id, "Connect WhatsApp first using /connect");
        return;
    }

    userState[msg.chat.id] = { step: "askNumber" };
    bot.sendMessage(msg.chat.id, "Enter member number with country code:");
});

// ================= MESSAGE HANDLER =================
bot.on('message', async (msg) => {

    const chatId = msg.chat.id;

    if (!userState[chatId]) return;

    if (userState[chatId].step === "askNumber") {
        const cleanNumber = msg.text.replace(/\D/g, '');
userState[chatId].number = cleanNumber + "@c.us";
        userState[chatId].step = "askName";
        bot.sendMessage(chatId, "Enter group name:");
        return;
    }

    if (userState[chatId].step === "askName") {
        userState[chatId].groupName = msg.text;
        userState[chatId].step = "askQuantity";
        bot.sendMessage(chatId, "Enter quantity:");
        return;
    }

    if (userState[chatId].step === "askQuantity") {

        const qty = parseInt(msg.text);
        const name = userState[chatId].groupName;
        const number = userState[chatId].number;

        bot.sendMessage(chatId, "Creating groups...");

    for (let i = 1; i <= qty; i++) {

    const isRegistered = await client.isRegisteredUser(number);

    if (!isRegistered) {
        bot.sendMessage(chatId, "Number is not registered on WhatsApp.");
        return;
    }

    const group = await client.createGroup(
        name + " " + i,
        [number]
    );

    lastGroup = group.gid._serialized;

    bot.sendMessage(chatId, "Created: " + name + " " + i);

    await sleep(10000);
}

        bot.sendMessage(chatId, "All groups created successfully!");

        delete userState[chatId];
    }
});

// ================= ADD MEMBER =================
bot.onText(/\/add (\d+)/, async (msg, match) => {

    if (!lastGroup) {
        bot.sendMessage(msg.chat.id, "No group available.");
        return;
    }

    const number = match[1] + "@c.us";

    await client.addParticipants(lastGroup, [number]);

    bot.sendMessage(msg.chat.id, "Member Added Successfully!");
});