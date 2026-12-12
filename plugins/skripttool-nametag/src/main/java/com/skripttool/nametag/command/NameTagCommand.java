package com.skripttool.nametag.command;

import com.skripttool.nametag.NameTagManager;
import com.skripttool.nametag.SkriptNameTagPlugin;
import org.bukkit.ChatColor;
import org.bukkit.command.Command;
import org.bukkit.command.CommandExecutor;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabCompleter;
import org.bukkit.entity.Player;
import org.jetbrains.annotations.NotNull;

import java.util.ArrayList;
import java.util.List;

/** `/skripttoolnametag <status|reload>` — 이름표 상태 확인과 설정 다시 읽기. */
public final class NameTagCommand implements CommandExecutor, TabCompleter {

    private final SkriptNameTagPlugin plugin;

    public NameTagCommand(SkriptNameTagPlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public boolean onCommand(@NotNull CommandSender sender, @NotNull Command command, @NotNull String label, @NotNull String[] args) {
        String action = args.length > 0 ? args[0].toLowerCase() : "status";
        NameTagManager manager = plugin.getNameTagManager();

        if (action.equals("reload")) {
            plugin.reloadNameTagSettings();
            sender.sendMessage(ChatColor.GREEN + "[SkriptTool-NameTag] 설정을 다시 읽었습니다.");
            return true;
        }

        if (!action.equals("status")) {
            sender.sendMessage(ChatColor.YELLOW + "사용법: /" + label + " <status|reload>");
            return true;
        }

        sender.sendMessage(ChatColor.AQUA + "[SkriptTool-NameTag] " + plugin.getDescription().getVersion());
        if (sender instanceof Player player) {
            sender.sendMessage(ChatColor.GRAY + "내 이름표: " + ChatColor.RESET + manager.getText(player));
        } else {
            sender.sendMessage(ChatColor.GRAY + "플레이어에서 실행하면 내 이름표 문구를 보여 줍니다.");
        }
        return true;
    }

    @Override
    public List<String> onTabComplete(@NotNull CommandSender sender, @NotNull Command command, @NotNull String alias, @NotNull String[] args) {
        List<String> result = new ArrayList<>();
        if (args.length <= 1) {
            for (String option : new String[]{"status", "reload"}) {
                if (args.length == 0 || option.startsWith(args[0].toLowerCase())) {
                    result.add(option);
                }
            }
        }
        return result;
    }
}
