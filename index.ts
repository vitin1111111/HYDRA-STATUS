import "dotenv/config";
import {
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  Guild,
  GuildMember,
  TextChannel,
} from "discord.js";

const TOKEN = required("DISCORD_BOT_TOKEN");
const HYDRA_API_URL = required("HYDRA_API_URL").replace(/\/$/, "");
const HYDRA_BOT_API_KEY = required("HYDRA_BOT_API_KEY");
const GUILD_ID = process.env.DISCORD_GUILD_ID ?? "1526298581873459220";
const BUYER_ROLE_ID = process.env.DISCORD_BUYER_ROLE_ID ?? "1536881467026571285";
const STATUS_CHANNEL_ID = process.env.DISCORD_STATUS_CHANNEL_ID ?? "1528902136060973318";
const POLL_MS = 15_000;

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} não configurado`);
  return value;
}

type Buyer = {
  discordUserId: string;
  displayName: string;
  plan: "highlight" | "midlight";
  expiresAt: string;
};

type Snapshot = {
  generatedAt: string;
  buyers: Buyer[];
};

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers] });
let lastEmbedMessageId: string | undefined;
let running = false;

async function getSnapshot(): Promise<Snapshot> {
  const response = await fetch(`${HYDRA_API_URL}/api/bot/snapshot`, {
    headers: { Authorization: `Bearer ${HYDRA_BOT_API_KEY}` },
  });
  if (!response.ok) throw new Error(`Hydra API ${response.status}: ${(await response.text()).slice(0, 240)}`);
  return (await response.json()) as Snapshot;
}

function activeBuyers(snapshot: Snapshot): Buyer[] {
  const now = Date.now();
  return snapshot.buyers.filter((buyer) => new Date(buyer.expiresAt).getTime() > now);
}

async function setRole(member: GuildMember, active: boolean) {
  const hasRole = member.roles.cache.has(BUYER_ROLE_ID);
  if (active && !hasRole) await member.roles.add(BUYER_ROLE_ID, "Hydra Key ativa");
  if (!active && hasRole) await member.roles.remove(BUYER_ROLE_ID, "Hydra Key expirada/removida");
}

function minutesLeft(expiresAt: string) {
  return Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 60_000));
}

function renderEmbed(snapshot: Snapshot, buyers: Buyer[]) {
  const highlight = buyers.filter((buyer) => buyer.plan === "highlight");
  const midlight = buyers.filter((buyer) => buyer.plan === "midlight");
  const lines = (items: Buyer[]) => items.length
    ? items.map((buyer) => `• ${buyer.displayName} — ${minutesLeft(buyer.expiresAt)} min`).join("\n")
    : "Nenhum comprador ativo";

  return new EmbedBuilder()
    .setTitle("HYDRA NOTIFIER • BUYERS")
    .setDescription("Slots e compradores ativos sincronizados pelo bot Hydra.")
    .setColor(0x2f80ff)
    .addFields(
      { name: `HIGHLIGHT • ${highlight.length}/6`, value: lines(highlight), inline: false },
      { name: `MIDLIGHT • ${midlight.length}/5`, value: lines(midlight), inline: false },
    )
    .setFooter({ text: "Hydra Notifier • atualização automática" })
    .setTimestamp(new Date(snapshot.generatedAt));
}

async function updateDiscord(guild: Guild, snapshot: Snapshot) {
  const buyers = activeBuyers(snapshot);
  const activeIds = new Set(buyers.map((buyer) => buyer.discordUserId));
  const members = await guild.members.fetch();

  for (const member of members.values()) {
    if (member.user.bot) continue;
    await setRole(member, activeIds.has(member.id));
  }

  const channel = await guild.channels.fetch(STATUS_CHANNEL_ID);
  if (!channel?.isTextBased()) throw new Error("Canal de status não é um canal de texto acessível");
  const textChannel = channel as TextChannel;
  const embed = renderEmbed(snapshot, buyers);
  const existing = lastEmbedMessageId ? await textChannel.messages.fetch(lastEmbedMessageId).catch(() => null) : null;
  if (existing && existing.author.id === client.user?.id) {
    await existing.edit({ embeds: [embed] });
  } else {
    const recent = await textChannel.messages.fetch({ limit: 50 });
    const botMessage = recent.find((message) => message.author.id === client.user?.id && message.embeds[0]?.title === "HYDRA NOTIFIER • BUYERS");
    if (botMessage) {
      lastEmbedMessageId = botMessage.id;
      await botMessage.edit({ embeds: [embed] });
    } else {
      const sent = await textChannel.send({ embeds: [embed] });
      lastEmbedMessageId = sent.id;
    }
  }

  console.log(`[HydraBot] ${buyers.length} Buyers ativos; embed atualizada em ${new Date().toISOString()}`);
}

async function syncOnce() {
  if (running) return;
  running = true;
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const snapshot = await getSnapshot();
    await updateDiscord(guild, snapshot);
  } catch (error) {
    console.error("[HydraBot] sincronização falhou", error);
  } finally {
    running = false;
  }
}

client.once("ready", async () => {
  console.log(`[HydraBot] conectado como ${client.user?.tag}`);
  await syncOnce();
  setInterval(() => void syncOnce(), POLL_MS);
});

process.on("SIGINT", () => { client.destroy(); process.exit(0); });
process.on("SIGTERM", () => { client.destroy(); process.exit(0); });

await client.login(TOKEN);
