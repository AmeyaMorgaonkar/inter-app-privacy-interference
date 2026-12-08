package expo.modules.packagemanager

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ApplicationInfo
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
import android.os.Build
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.util.concurrent.ConcurrentHashMap

class PackageManagerModule : Module() {
    private var cachedApps: List<Map<String, Any?>>? = null
    private val iconCache = ConcurrentHashMap<String, String>()
    private var packageReceiver: BroadcastReceiver? = null

    override fun definition() = ModuleDefinition {
        Name("PackageManager")

        Events("onPackageAdded", "onPackageRemoved", "onPackageUpdated")

        OnCreate {
            registerPackageReceiver()
        }

        OnDestroy {
            unregisterPackageReceiver()
        }

        Function("ping") {
            "pong"
        }

        AsyncFunction("getInstalledApps") { forceRefresh: Boolean? ->
            val cached = cachedApps
            if (forceRefresh != true && cached != null) {
                return@AsyncFunction cached
            }

            val context = appContext.reactContext ?: return@AsyncFunction emptyList<Map<String, Any?>>()
            val pm = context.packageManager

            val packages: List<PackageInfo> = try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    pm.getInstalledPackages(PackageManager.PackageInfoFlags.of(PackageManager.GET_PERMISSIONS.toLong()))
                } else {
                    @Suppress("DEPRECATION")
                    pm.getInstalledPackages(PackageManager.GET_PERMISSIONS)
                }
            } catch (e: Exception) {
                emptyList()
            }

            val result = packages.map { pkg ->
                parsePackageInfo(pm, pkg)
            }

            cachedApps = result
            result
        }

        AsyncFunction("getAppIcon") { packageName: String ->
            val cached = iconCache[packageName]
            if (cached != null) return@AsyncFunction cached

            val context = appContext.reactContext ?: return@AsyncFunction null
            val pm = context.packageManager

            try {
                val appInfo = pm.getApplicationInfo(packageName, 0)
                val iconBase64 = getAppIconBase64(pm, appInfo)
                if (iconBase64 != null) {
                    iconCache[packageName] = iconBase64
                }
                iconBase64
            } catch (e: Exception) {
                null
            }
        }

        AsyncFunction("getAppInfo") { packageName: String ->
            val context = appContext.reactContext ?: return@AsyncFunction null
            val pm = context.packageManager

            try {
                val pkg = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    pm.getPackageInfo(packageName, PackageManager.PackageInfoFlags.of(PackageManager.GET_PERMISSIONS.toLong()))
                } else {
                    @Suppress("DEPRECATION")
                    pm.getPackageInfo(packageName, PackageManager.GET_PERMISSIONS)
                }
                parsePackageInfo(pm, pkg)
            } catch (e: Exception) {
                null
            }
        }
    }

    private fun parsePackageInfo(pm: PackageManager, pkg: PackageInfo): Map<String, Any?> {
        val appInfo = pkg.applicationInfo
        val isSystem = appInfo != null && (appInfo.flags and ApplicationInfo.FLAG_SYSTEM) != 0
        val displayName = appInfo?.let { pm.getApplicationLabel(it).toString() } ?: pkg.packageName
        val installSource = getInstallSource(pm, pkg.packageName)

        val permissionsList = mutableListOf<Map<String, Any>>()
        pkg.requestedPermissions?.forEach { perm ->
            val isGranted = pm.checkPermission(perm, pkg.packageName) == PackageManager.PERMISSION_GRANTED
            permissionsList.add(
                mapOf(
                    "name" to perm,
                    "granted" to isGranted
                )
            )
        }

        return mapOf(
            "packageName" to pkg.packageName,
            "displayName" to displayName,
            "installSource" to (installSource ?: "unknown"),
            "firstInstallTime" to pkg.firstInstallTime,
            "lastUpdateTime" to pkg.lastUpdateTime,
            "isSystemApp" to isSystem,
            "icon" to null,
            "permissions" to permissionsList
        )
    }

    private fun registerPackageReceiver() {
        val context = appContext.reactContext ?: return
        if (packageReceiver != null) return

        val receiver = object : BroadcastReceiver() {
            override fun onReceive(ctx: Context?, intent: Intent?) {
                val action = intent?.action ?: return
                val packageName = intent.data?.schemeSpecificPart ?: return
                val pm = ctx?.packageManager ?: return
                val isReplacing = intent.getBooleanExtra(Intent.EXTRA_REPLACING, false)

                when (action) {
                    Intent.ACTION_PACKAGE_REMOVED -> {
                        if (isReplacing) return
                        cachedApps = cachedApps?.filter { it["packageName"] != packageName }
                        iconCache.remove(packageName)
                        this@PackageManagerModule.sendEvent("onPackageRemoved", mapOf("packageName" to packageName))
                    }
                    Intent.ACTION_PACKAGE_ADDED -> {
                        if (isReplacing) return
                        try {
                            val pkg = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                pm.getPackageInfo(packageName, PackageManager.PackageInfoFlags.of(PackageManager.GET_PERMISSIONS.toLong()))
                            } else {
                                @Suppress("DEPRECATION")
                                pm.getPackageInfo(packageName, PackageManager.GET_PERMISSIONS)
                            }
                            val parsed = parsePackageInfo(pm, pkg)
                            cachedApps = (cachedApps?.filter { it["packageName"] != packageName } ?: emptyList()) + parsed
                            iconCache.remove(packageName)
                            this@PackageManagerModule.sendEvent("onPackageAdded", parsed)
                        } catch (e: Exception) {
                            // Package may have been removed before inspection
                        }
                    }
                    Intent.ACTION_PACKAGE_REPLACED -> {
                        try {
                            val pkg = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                pm.getPackageInfo(packageName, PackageManager.PackageInfoFlags.of(PackageManager.GET_PERMISSIONS.toLong()))
                            } else {
                                @Suppress("DEPRECATION")
                                pm.getPackageInfo(packageName, PackageManager.GET_PERMISSIONS)
                            }
                            val parsed = parsePackageInfo(pm, pkg)
                            cachedApps = (cachedApps?.filter { it["packageName"] != packageName } ?: emptyList()) + parsed
                            iconCache.remove(packageName)
                            this@PackageManagerModule.sendEvent("onPackageUpdated", parsed)
                        } catch (e: Exception) {
                            // Package may have been removed before inspection
                        }
                    }
                }
            }
        }

        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_PACKAGE_ADDED)
            addAction(Intent.ACTION_PACKAGE_REMOVED)
            addAction(Intent.ACTION_PACKAGE_REPLACED)
            addDataScheme("package")
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED)
        } else {
            context.registerReceiver(receiver, filter)
        }
        packageReceiver = receiver
    }

    private fun unregisterPackageReceiver() {
        val context = appContext.reactContext ?: return
        packageReceiver?.let {
            try {
                context.unregisterReceiver(it)
            } catch (e: Exception) {
                // Ignore if unregister fails
            }
        }
        packageReceiver = null
    }

    private fun getInstallSource(pm: PackageManager, packageName: String): String? {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                pm.getInstallSourceInfo(packageName).installingPackageName
            } else {
                @Suppress("DEPRECATION")
                pm.getInstallerPackageName(packageName)
            }
        } catch (e: Exception) {
            null
        }
    }

    private fun getAppIconBase64(pm: PackageManager, appInfo: ApplicationInfo): String? {
        return try {
            val drawable = pm.getApplicationIcon(appInfo)
            val bitmap = drawableToBitmap(drawable)
            val outputStream = ByteArrayOutputStream()
            bitmap.compress(Bitmap.CompressFormat.PNG, 80, outputStream)
            val byteArray = outputStream.toByteArray()
            "data:image/png;base64," + Base64.encodeToString(byteArray, Base64.NO_WRAP)
        } catch (e: Exception) {
            null
        }
    }

    private fun drawableToBitmap(drawable: Drawable): Bitmap {
        val size = 48
        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        drawable.setBounds(0, 0, canvas.width, canvas.height)
        drawable.draw(canvas)
        return bitmap
    }
}
