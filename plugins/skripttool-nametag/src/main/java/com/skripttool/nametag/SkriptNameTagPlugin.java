package com.skripttool.nametag;

import com.skripttool.nametag.command.NameTagCommand;
import com.skripttool.nametag.skript.EffHideNameTag;
import com.skripttool.nametag.skript.EffResetNameTag;
import com.skripttool.nametag.skript.EffSetNameTag;
import com.skripttool.nametag.skript.EffSetNameTagPrefix;
import com.skripttool.nametag.skript.EffSetNameTagSuffix;
import com.skripttool.nametag.skript.EffShowNameTag;
import com.skripttool.nametag.skript.ExprNameTag;
import org.bukkit.Bukkit;
import org.bukkit.plugin.java.JavaPlugin;

/**
 * SkriptTool NameTag — 플레이어 머리 위 이름표를 Skript 로 바꾸는 자체 지원 플러그인.
 *
 * Skript 가 없어도 플러그인 자체는 켜지지만, 이름표를 바꾸는 문법은 Skript 가 있을 때만
 * 등록합니다. 문법 등록에 실패해도 서버는 계속 돌아가고 로그에 이유가 남습니다.
 */
public final class SkriptNameTagPlugin extends JavaPlugin {

    private static SkriptNameTagPlugin instance;

    private NameTagManager nameTagManager;

    public static SkriptNameTagPlugin getInstance() {
        return instance;
    }

    @Override
    public void onEnable() {
        instance = this;
        saveDefaultConfig();

        this.nameTagManager = new NameTagManager(this);
        this.nameTagManager.start();

        Bukkit.getPluginManager().registerEvents(new NameTagListener(this), this);

        NameTagCommand command = new NameTagCommand(this);
        if (getCommand("skripttoolnametag") != null) {
            getCommand("skripttoolnametag").setExecutor(command);
            getCommand("skripttoolnametag").setTabCompleter(command);
        }

        if (Bukkit.getPluginManager().getPlugin("Skript") != null) {
            registerSkriptSyntax();
        } else {
            getLogger().warning("Skript 를 찾지 못했습니다. 이름표 문법은 등록하지 않고 표시 기능만 켭니다.");
        }

        getLogger().info("SkriptTool-NameTag " + getDescription().getVersion() + " 활성화"
                + (Bukkit.getPluginManager().getPlugin("Skript") != null ? " (Skript 문법 포함)" : " (Skript 없이 표시만)"));
    }

    @Override
    public void onDisable() {
        if (nameTagManager != null) {
            nameTagManager.stop();
        }
        instance = null;
    }

    /**
     * Skript 문법을 등록합니다.
     * SkriptAddon(#loadClasses) 대신 Skript.registerEffect/registerExpression 을 직접 부릅니다.
     * 이 방식이 Skript 2.7 ~ 최신까지 같은 코드로 동작합니다.
     */
    private void registerSkriptSyntax() {
        try {
            ch.njol.skript.Skript.registerEffect(EffSetNameTag.class,
                    "set name[ ]tag [text] of %offlineplayer% to %string%",
                    "set %offlineplayer%'s name[ ]tag [text] to %string%");
            ch.njol.skript.Skript.registerEffect(EffSetNameTagPrefix.class,
                    "set name[ ]tag prefix of %offlineplayer% to %string%");
            ch.njol.skript.Skript.registerEffect(EffSetNameTagSuffix.class,
                    "set name[ ]tag suffix of %offlineplayer% to %string%");
            ch.njol.skript.Skript.registerEffect(EffResetNameTag.class,
                    "reset name[ ]tag [text] of %offlineplayer%");
            ch.njol.skript.Skript.registerEffect(EffHideNameTag.class,
                    "hide name[ ]tag of %offlineplayer%");
            ch.njol.skript.Skript.registerEffect(EffShowNameTag.class,
                    "show name[ ]tag of %offlineplayer%");
            ch.njol.skript.Skript.registerExpression(ExprNameTag.class, String.class,
                    ch.njol.skript.lang.ExpressionType.SIMPLE,
                    "[the] name[ ]tag [text] of %offlineplayer%",
                    "%offlineplayer%'s name[ ]tag [text]");
            getLogger().info("Skript 이름표 문법 7개를 등록했습니다.");
        } catch (Throwable error) {
            getLogger().warning("Skript 문법을 등록하지 못했습니다: " + error);
            getLogger().warning("서버의 Skript 버전과 이 플러그인의 skriptApi 빌드 값을 맞춰 다시 빌드해 보세요.");
        }
    }

    public NameTagManager getNameTagManager() {
        return nameTagManager;
    }

    public void reloadNameTagSettings() {
        reloadConfig();
        if (nameTagManager != null) {
            // 지금까지 정해 둔 이름표 설정을 새 관리자로 넘겨, 설정만 다시 읽고도
            // 플레이어별 이름표가 사라지지 않게 합니다.
            java.util.Map<java.util.UUID, com.skripttool.nametag.NameTagData> saved = nameTagManager.snapshotData();
            nameTagManager.stop();
            nameTagManager = new NameTagManager(this);
            // start() 는 내부에서 stop() 을 한 번 더 부르므로 먼저 시작하고 설정을 되살립니다.
            nameTagManager.start();
            nameTagManager.restoreData(saved);
            for (org.bukkit.entity.Player player : Bukkit.getOnlinePlayers()) {
                nameTagManager.apply(player);
            }
        }
    }
}
