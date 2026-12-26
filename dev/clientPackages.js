var clientPackages = clientPackages || (function () {

    var url = 'URL_TO_REPLACE';
    var packages = [];

    Promise = window.Promise || function (callback) {
        var thenCallbacks = [];
        var catchCallback = null;
        this.then = function (f) {
            thenCallbacks.push(f);
            return this;
        };
        this.catch = function (f) {
            if (catchCallback === null) {
                catchCallback = f;
            }
            return this;
        };
        var resolve = function () {
            for (var i in thenCallbacks) {
                thenCallbacks[i].apply(null, arguments);
            }
        };
        var reject = function () {
            if (catchCallback !== null) {
                catchCallback.apply(null, arguments);
            }
        };
        window.setTimeout(function () {
            callback(resolve, reject);
        }, 16);
    };

    var load = function (name, timeout) {
        var xhp = new XMLHttpRequest();
        xhp.onreadystatechange = function () {
            if (xhp.readyState === 4) {
                if (xhp.status === 200) {
                    (new Function(xhp.responseText))();
                    return;
                }
                packages[name][0] = -1; // error
                var pending = null;
                while (typeof (pending = packages[name][2].shift()) !== 'undefined') {
                    pending[1](); // reject
                }
            }
        };
        xhp.timeout = timeout * 1000;
        xhp.open('POST', url + '?n=' + name, true);
        xhp.setRequestHeader("Content-type", "application/x-www-form-urlencoded");
        xhp.send('');
    };

    var resolve = function (name, callback) {
        callback((new Function(packages[name][1]))());
    };

    var resolveAllPending = function (name) {
        var pending = null;
        while (typeof (pending = packages[name][2].shift()) !== 'undefined') {
            resolve(name, pending[0]);
        }
    };

    var get = function (name, options) { // Available options: timeout (int in seconds)
        return new Promise(function (resolveCallback, rejectCallback) {
            var addPending = function () {
                packages[name][2].push([resolveCallback, rejectCallback]);
            };
            if (typeof options === 'undefined') {
                options = {};
            }
            var timeout = typeof options.timeout !== "undefined" ? options.timeout : 60;
            if (typeof packages[name] === 'undefined') {
                packages[name] = [0, null, [], []]; // status, getter, pending, jsFilesToWait
                addPending();
                load(name, timeout);
            } else {
                if (packages[name][0] === 1) { // loaded
                    resolve(name, resolveCallback);
                } else if (packages[name][0] === 2) { // prepared
                    addPending();
                    (new Function(packages[name][3]))();
                    delete packages[name][3];
                } else { // loading
                    addPending();
                    if (packages[name][0] === -1) {
                        packages[name][0] = 0; // loading
                        load(name, timeout);
                    }
                }
            }
        });
    };

    var addPackage = function (name, get, data) {
        var jsFilesToWait = data !== undefined && data[0] !== undefined ? data[0] : [];
        var status = jsFilesToWait.length > 0 ? 0 : 1;
        if (typeof packages[name] === 'undefined') {
            packages[name] = [status, get, [], jsFilesToWait]; // status, getter, pending, jsFilesToWait
        } else {
            packages[name][0] = status;
            packages[name][1] = get;
            packages[name][3] = jsFilesToWait;
        }
        if (status === 1) {
            resolveAllPending(name);
        }
    };

    var preparePackage = function (name, js) {
        if (typeof packages[name] === 'undefined') {
            packages[name] = [2, null, [], js]; // status, getter, pending, prepared
        }
    };

    var onFileLoaded = function (element) {
        if (element.tagName.toLowerCase() === 'script') {
            var src = element.getAttribute('src');
            if (src !== null) {
                for (var name in packages) {
                    if (packages[name][0] === 0) {
                        var index = packages[name][3].indexOf(src);
                        if (index !== -1) {
                            packages[name][3].splice(index, 1);
                        }
                        if (packages[name][3].length === 0) {
                            packages[name][0] = 1; // loaded
                            resolveAllPending(name);
                        }
                    }
                }
            }
        }
    };

    return {
        'get': get,
        '__a': addPackage, // internal function
        '__p': preparePackage, // internal function
        '__l': onFileLoaded // internal function
    };

}());
