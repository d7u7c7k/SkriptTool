package com.skripttool.nametag;

import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.serializer.legacy.LegacyComponentSerializer;
import org.bukkit.Bukkit;
import org.bukkit.Color;
import org.bukkit.OfflinePlayer;
import org.bukkit.entity.Display;
import org.bukkit.entity.Player;
import org.bukkit.entity.TextDisplay;
import org.bukkit.plugin.java.JavaPlugin;
import org.bukkit.scheduler.BukkitTask;
import org.bukkit.scoreboard.Scoreboard;
import org.bukkit.scoreboard.Team;
import org.bukkit.util.Transformation;
import org.jetbrains.annotations.NotNull;
import org.jetbrains.annotations.Nullable;
import org.joml.Quaternionf;
import org.joml.Vector3f;

import java.util.ArrayList;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 이름표(네임태그) 표시 담당.
 *
 * 두 가지를 함께 씁니다.
 *  1) 스코어보드 팀 — 바닐라 이름표를 숨깁니다. 팀 하나에 플레이어 한 명을 넣고
 *     NAME_TAG_VISIBILITY 를 NEVER 로 두면 머리 위 기본 이름이 사라집니다.
 *     (팀은 메인 스코어보드에 만들어 다른 플러그인의 사이드바를 건드리지 않습니다.)
 *  2) TextDisplay — 우리가 만든 문구를 머리 위에 띄웁니다. 1.19.4 부터 있는 표시 엔티티라
 *     최신 버전에서도 같은 방식으로 동작합니다.
 *
 * 플레이어가 접속을 끊으면 표시 엔티티만 지우고 설정값은 메모리에 남겨 두었다가,
 * 다시 접속하면 그대로 보여 줍니다. 서버를 재시작하면 초기화됩니다.
 */
public final class NameTagManager {

    /** & 색상 코드를 Component 로 바꿉니다. */
    private static final LegacyComponentSerializer LEGACY = LegacyComponentSerializer.legacyAmpersand();

    private final JavaPlugin plugin;
    private final Map<UUID, NameTagData> data = new ConcurrentHashMap<>();
    private final Map<UUID, TextDisplay> displays = new ConcurrentHashMap<>();
    private final Map<UUID, Team> teams = new ConcurrentHashMap<>();

    private final boolean shadow;
    private final boolean ridePlayer;
    private final float viewRange;
    private final float offsetY;
    private final long updateInterval;

    private BukkitTask updateTask;
    private BukkitTask followTask;

    public NameTagManager(@NotNull JavaPlugin plugin) {
        this.plugin = plugin;
        this.shadow = plugin.getConfig().getBoolean("shadow", true);
        this.ridePlayer = plugin.getConfig().getBoolean("ride-player", true);
        this.viewRange = (float) plugin.getConfig().getDouble("view-range", 2.0D);
        this.offsetY = (float) plugin.getConfig().getDouble("offset-y", 0.55D);
        long ticks = plugin.getConfig().getLong("update-interval-ticks", 20L);
        this.updateInterval = Math.max(5L, ticks);
    }

    public void start() {
        stop();
        // 표시 엔티티가 사라졌는지 확인하는 안전 점검 (기본 1초)
        updateTask = Bukkit.getScheduler().runTaskTimer(plugin, this::verifyAll, updateInterval, updateInterval);
        if (!ridePlayer) {
            // 탑승 모드를 못 쓰는 경우에는 짧은 주기로 머리 위를 따라가게 합니다.
            followTask = Bukkit.getScheduler().runTaskTimer(plugin, this::followAll, 2L, 2L);
        }
    }

    public void stop() {
        if (updateTask != null) {
            updateTask.cancel();
            updateTask = null;
        }
        if (followTask != null) {
            followTask.cancel();
            followTask = null;
        }
        for (UUID id : new ArrayList<>(displays.keySet())) {
            removeDisplay(id);
        }
        for (UUID id : new ArrayList<>(teams.keySet())) {
            Team team = teams.remove(id);
            unregisterTeam(team);
        }
        data.clear();
        displays.clear();
    }

    /**
     * 지금까지 정해 둔 이름표 설정의 사본. 설정 파일을 다시 읽을 때
     * 새 NameTagManager 로 옮겨 적어, /skripttoolnametag reload 로 이름표가 사라지지 않게 합니다.
     */
    @NotNull
    public Map<UUID, NameTagData> snapshotData() {
        return new java.util.HashMap<>(data);
    }

    /** snapshotData 로 받은 설정을 그대로 되살립니다. */
    public void restoreData(@NotNull Map<UUID, NameTagData> saved) {
        data.putAll(saved);
    }

    /* ── Skript 문법이 부르는 공개 메서드 ───────────────────────────────── */

    /** 이름표 전체 문구를 정합니다. */
    public void setText(@NotNull OfflinePlayer target, @Nullable String text) {
        NameTagData entry = dataOf(target);
        entry.setText(text);
        entry.setHidden(false);
        refresh(target);
    }

    /** 이름표 접두사를 정합니다. */
    public void setPrefix(@NotNull OfflinePlayer target, @Nullable String prefix) {
        NameTagData entry = dataOf(target);
        entry.setPrefix(prefix);
        entry.setHidden(false);
        refresh(target);
    }

    /** 이름표 접미사를 정합니다. */
    public void setSuffix(@NotNull OfflinePlayer target, @Nullable String suffix) {
        NameTagData entry = dataOf(target);
        entry.setSuffix(suffix);
        entry.setHidden(false);
        refresh(target);
    }

    /** 직접 정한 이름표를 모두 지우고 원래 플레이어 이름으로 돌립니다. */
    public void reset(@NotNull OfflinePlayer target) {
        data.remove(target.getUniqueId());
        Player online = onlineOf(target);
        if (online != null) {
            cleanup(online.getUniqueId(), online.getName());
            return;
        }
        // 오프라인일 때는 팀에 남은 이름을 지울 수 없으므로 팀 자체를 없앱니다.
        // (팀을 남기면 다시 접속했을 때 바닐라 이름표가 계속 숨겨집니다)
        unregisterTeam(teams.remove(target.getUniqueId()));
    }

    /** 이름표를 숨깁니다. 문구는 저장해 두었다가 show 로 되돌립니다. */
    public void hide(@NotNull OfflinePlayer target) {
        NameTagData entry = dataOf(target);
        entry.setHidden(true);
        Player online = onlineOf(target);
        if (online == null) {
            return;
        }
        removeDisplay(online.getUniqueId());
        // 바닐라 이름표도 함께 숨겨야 합니다. (표시 엔티티만 지우면 원래 이름이 그대로 보입니다)
        ensureTeam(online);
    }

    /** 숨긴 이름표를 다시 보이게 합니다. */
    public void show(@NotNull OfflinePlayer target) {
        NameTagData entry = dataOf(target);
        entry.setHidden(false);
        refresh(target);
    }

    /** 지금 보이는 이름표 문구(접두사 + 문구 + 접미사)를 돌려줍니다. */
    @NotNull
    public String getText(@NotNull OfflinePlayer target) {
        NameTagData entry = data.get(target.getUniqueId());
        String name = target.getName() == null ? "player" : target.getName();
        Player online = onlineOf(target);
        if (online != null) {
            name = online.getName();
        }
        if (entry == null) {
            return name;
        }
        return compose(name, entry);
    }

    /* ── 접속·퇴장 ───────────────────────────────────────────────────── */

    public void handleJoin(@NotNull Player player) {
        if (!data.containsKey(player.getUniqueId())) {
            return;
        }
        // 월드·스코어보드가 준비된 다음 틱에 그립니다.
        Bukkit.getScheduler().runTask(plugin, () -> apply(player));
    }

    public void handleQuit(@NotNull Player player) {
        removeDisplay(player.getUniqueId());
        Team team = teams.remove(player.getUniqueId());
        if (team != null) {
            try {
                if (team.hasEntry(player.getName())) {
                    team.removeEntry(player.getName());
                }
                if (team.getEntries().isEmpty()) {
                    unregisterTeam(team);
                }
            } catch (IllegalStateException ignored) {
                // 이미 지워진 팀이면 그대로 둡니다.
            }
        }
    }

    /* ── 내부 ─────────────────────────────────────────────────────────── */

    @NotNull
    private NameTagData dataOf(@NotNull OfflinePlayer target) {
        return data.computeIfAbsent(target.getUniqueId(), id -> new NameTagData());
    }

    @Nullable
    private Player onlineOf(@NotNull OfflinePlayer target) {
        Player player = target.getPlayer();
        return player != null && player.isOnline() ? player : null;
    }

    private void refresh(@NotNull OfflinePlayer target) {
        Player online = onlineOf(target);
        if (online == null) {
            return;
        }
        if (Bukkit.isPrimaryThread()) {
            apply(online);
        } else {
            Bukkit.getScheduler().runTask(plugin, () -> apply(online));
        }
    }

    private String compose(String name, NameTagData entry) {
        String base = entry.getText().isEmpty() ? name : entry.getText();
        return entry.getPrefix() + base + entry.getSuffix();
    }

    /** 플레이어 한 명의 이름표를 지금 설정에 맞춥니다. */
    public void apply(@NotNull Player player) {
        if (!player.isOnline()) {
            return;
        }
        NameTagData entry = data.get(player.getUniqueId());
        if (entry == null || entry.isEmpty()) {
            cleanup(player.getUniqueId(), player.getName());
            return;
        }
        if (entry.isHidden()) {
            removeDisplay(player.getUniqueId());
            ensureTeam(player);
            return;
        }
        String text = compose(player.getName(), entry);
        if (text.trim().isEmpty()) {
            removeDisplay(player.getUniqueId());
            return;
        }
        ensureTeam(player);
        TextDisplay display = displays.get(player.getUniqueId());
        if (display == null || !display.isValid() || !display.getWorld().equals(player.getWorld())) {
            removeDisplay(player.getUniqueId());
            display = spawnDisplay(player);
            displays.put(player.getUniqueId(), display);
        }
        display.setText(LEGACY.deserialize(text));
        if (ridePlayer && !player.getPassengers().contains(display)) {
            player.addPassenger(display);
        }
        if (ridePlayer) {
            applyOffset(display);
        }
    }

    /** 이름표 표시 엔티티를 만듭니다. */
    @NotNull
    private TextDisplay spawnDisplay(@NotNull Player player) {
        TextDisplay display = player.getWorld().spawn(player.getEyeLocation(), TextDisplay.class, entity -> {
            entity.setBillboard(Display.Billboard.CENTER);
            entity.setShadowed(shadow);
            entity.setSeeThrough(false);
            entity.setViewRange(viewRange);
            entity.setPersistent(false);
            entity.setInvulnerable(true);
            entity.setSilent(true);
            entity.setGravity(false);
            entity.setTeleportDuration(2);
            entity.setBackgroundColor(Color.fromARGB(0, 0, 0, 0));
            entity.setText(Component.empty());
        });
        if (ridePlayer && !player.getPassengers().contains(display)) {
            player.addPassenger(display);
        }
        return display;
    }

    /** 탑승 중일 때 머리 위로 살짝 올립니다. */
    private void applyOffset(@NotNull TextDisplay display) {
        try {
            display.setTransformation(new Transformation(
                    new Vector3f(0.0F, offsetY, 0.0F),
                    new Quaternionf(),
                    new Vector3f(1.0F, 1.0F, 1.0F),
                    new Quaternionf()
            ));
        } catch (Throwable ignored) {
            // Transformation 을 지원하지 않는 아주 예전 서버에서는 그냥 탑승 위치에 둡니다.
        }
    }

    private void removeDisplay(@NotNull UUID id) {
        TextDisplay display = displays.remove(id);
        if (display == null) {
            return;
        }
        try {
            display.eject();
            display.remove();
        } catch (Throwable ignored) {
            // 이미 월드에서 사라진 엔티티면 넘어갑니다.
        }
    }

    /** 팀을 만들고 플레이어를 넣어 바닐라 이름표를 숨깁니다. */
    private void ensureTeam(@NotNull Player player) {
        Scoreboard scoreboard = Bukkit.getScoreboardManager().getMainScoreboard();
        String name = teamName(player.getUniqueId());
        Team team = scoreboard.getTeam(name);
        if (team == null) {
            team = scoreboard.registerNewTeam(name);
        }
        if (!team.hasEntry(player.getName())) {
            team.addEntry(player.getName());
        }
        if (team.getOption(Team.Option.NAME_TAG_VISIBILITY) != Team.OptionStatus.NEVER) {
            team.setOption(Team.Option.NAME_TAG_VISIBILITY, Team.OptionStatus.NEVER);
        }
        teams.put(player.getUniqueId(), team);
    }

    private void cleanup(@NotNull UUID id, @Nullable String playerName) {
        removeDisplay(id);
        Team team = teams.remove(id);
        if (team == null) {
            return;
        }
        try {
            if (playerName != null && team.hasEntry(playerName)) {
                team.removeEntry(playerName);
            }
            if (team.getEntries().isEmpty()) {
                unregisterTeam(team);
            }
        } catch (IllegalStateException ignored) {
            // 이미 지워진 팀이면 그대로 둡니다.
        }
    }

    private void unregisterTeam(@Nullable Team team) {
        if (team == null) {
            return;
        }
        try {
            team.unregister();
        } catch (IllegalStateException ignored) {
            // 이미 등록 해제된 팀입니다.
        }
    }

    /** 팀 이름은 16자 제한이 있어 uuid 앞 8자만 씁니다. */
    @NotNull
    private static String teamName(@NotNull UUID id) {
        return "stnt" + id.toString().replace("-", "").substring(0, 8);
    }

    /** 1초마다 표시 엔티티가 살아 있는지 확인합니다. */
    private void verifyAll() {
        for (Player player : Bukkit.getOnlinePlayers()) {
            if (!data.containsKey(player.getUniqueId())) {
                continue;
            }
            apply(player);
        }
    }

    /** 탑승 모드를 못 쓸 때 머리 위로 따라가게 합니다. */
    private void followAll() {
        for (Player player : Bukkit.getOnlinePlayers()) {
            TextDisplay display = displays.get(player.getUniqueId());
            if (display == null || !display.isValid()) {
                continue;
            }
            if (player.getPassengers().contains(display)) {
                continue;
            }
            display.teleport(player.getLocation().add(0.0D, 1.85D + offsetY, 0.0D));
        }
    }
}
