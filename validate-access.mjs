const token = process.env.DISCORD_BOT_TOKEN;
const guildId = process.env.DISCORD_GUILD_ID || "1526298581873459220";
const channelId = process.env.DISCORD_STATUS_CHANNEL_ID || "1528902136060973318";
const roleId = process.env.DISCORD_BUYER_ROLE_ID || "1536881467026571285";
if (!token) throw new Error("DISCORD_BOT_TOKEN ausente");
const headers = { Authorization: `Bot ${token}` };
async function discord(path) {
  const response = await fetch(`https://discord.com/api/v10${path}`, { headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status} ${body.message || "erro"}`);
  return body;
}
const me = await discord("/users/@me");
const guild = await discord(`/guilds/${guildId}`);
const channels = await discord(`/guilds/${guildId}/channels`);
const roles = await discord(`/guilds/${guildId}/roles`);
const channel = channels.find((item) => item.id === channelId);
const channelDetails = await discord(`/channels/${channelId}`);
const buyer = roles.find((item) => item.id === roleId);
const botRoleIds = (await discord(`/guilds/${guildId}/members/${me.id}`)).roles;
const botHighest = roles.filter((item) => botRoleIds.includes(item.id)).sort((a, b) => b.position - a.position)[0];
console.log(JSON.stringify({
  bot: me.username,
  guild: { id: guild.id, name: guild.name },
      channel: channel ? { id: channel.id, name: channel.name, type: channel.type, permissionOverwrites: channelDetails.permission_overwrites ?? [] } : null,

  buyerRole: buyer ? { id: buyer.id, name: buyer.name, position: buyer.position } : null,
  botHighestRole: botHighest ? { id: botHighest.id, name: botHighest.name, position: botHighest.position } : null,
  canManageBuyerRole: Boolean(botHighest && buyer && botHighest.position > buyer.position),
}, null, 2));
