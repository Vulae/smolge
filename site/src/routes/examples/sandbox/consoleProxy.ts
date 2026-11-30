export type ConsoleFormattableData = any[];

export type ConsoleMessage =
    | {
          type: 'unimplemented';
          prop: string | symbol;
      }
    | {
          type: 'invalid';
          prop: string | symbol;
      }
    | {
          type: 'log' | 'debug' | 'info' | 'warn' | 'error';
          data: ConsoleFormattableData;
      }
    | {
          type: 'table';
          columns: string[];
          table: string[][];
      }
    | {
          type: 'group';
          label: ConsoleFormattableData;
          collapsed: boolean;
      }
    | {
          type: 'groupend';
      }
    | {
          type: 'clear';
      };

export function createConsoleProxy(
    console: Console,
    onmessage: (message: ConsoleMessage) => unknown
): Console {
    const timers: Map<string, number> = new Map();
    const counters: Map<string, number> = new Map();

    return new Proxy(console, {
        get(target, prop, reciever) {
            const method: Function = Reflect.get(target, prop, reciever);

            if (typeof method !== 'function') {
                onmessage({
                    type: 'invalid',
                    prop
                });
                return method;
            }

            switch (prop) {
                case 'log':
                case 'debug':
                case 'info':
                case 'warn':
                case 'error': {
                    return (...data: any[]): any => {
                        onmessage({
                            type: prop,
                            data
                        });
                        return Reflect.apply(method, target, data);
                    };
                }
                case 'time': {
                    return (label: string = 'default'): any => {
                        if (timers.has(label)) {
                            onmessage({
                                type: 'warn',
                                data: [`Timer "${label}" already exists.`]
                            });
                        } else {
                            timers.set(label, performance.now());
                        }
                        return Reflect.apply(method, target, [label]);
                    };
                }
                case 'timeLog': {
                    return (label: string = 'default', ...data: any[]): any => {
                        const time = timers.get(label);
                        if (time === undefined) {
                            onmessage({
                                type: 'warn',
                                data: [`Timer "${label}" doesn't exist.`]
                            });
                        } else {
                            onmessage({
                                type: 'log',
                                data: [`${label}: ${performance.now() - time}ms`, ...data]
                            });
                        }
                        return Reflect.apply(method, target, [label, ...data]);
                    };
                }
                case 'timeEnd': {
                    return (label: string = 'default'): any => {
                        const time = timers.get(label);
                        timers.delete(label);
                        if (time === undefined) {
                            onmessage({
                                type: 'warn',
                                data: [`Timer "${label}" doesn't exist.`]
                            });
                        } else {
                            onmessage({
                                type: 'log',
                                data: [`${label}: ${performance.now() - time}ms - timer ended`]
                            });
                        }
                        return Reflect.apply(method, target, [label]);
                    };
                }
                case 'assert': {
                    return (condition: boolean = false, ...data: any[]): any => {
                        if (!condition) {
                            onmessage({
                                type: 'error',
                                data: ['Assertion failed:', ...data]
                            });
                        }
                        return Reflect.apply(method, target, [condition, ...data]);
                    };
                }
                case 'clear': {
                    return (): any => {
                        onmessage({
                            type: 'clear'
                        });
                        return Reflect.apply(method, target, []);
                    };
                    break;
                }
                case 'count': {
                    return (label: string = 'default'): any => {
                        const count = (counters.get(label) ?? 0) + 1;
                        onmessage({
                            type: 'log',
                            data: [`${label}: ${count}`]
                        });
                        counters.set(label, count);
                        return Reflect.apply(method, target, [label]);
                    };
                }
                case 'countReset': {
                    return (label: string = 'default'): any => {
                        if (!counters.delete(label)) {
                            onmessage({
                                type: 'warn',
                                data: [`Counter "${label}" doesn't exist.`]
                            });
                        } else {
                            onmessage({
                                type: 'log',
                                data: [`${label}: 0`]
                            });
                        }
                        return Reflect.apply(method, target, [label]);
                    };
                }
                case 'dir':
                case 'dirxml': {
                    return (...data: any[]): any => {
                        onmessage({
                            type: 'log',
                            data
                        });
                        return Reflect.apply(method, target, data);
                    };
                }
                case 'group':
                case 'groupCollapsed': {
                    return (...data: any[]): any => {
                        onmessage({
                            type: 'group',
                            label: data,
                            collapsed: prop == 'groupCollapsed'
                        });
                        return Reflect.apply(method, target, data);
                    };
                }
                case 'groupEnd': {
                    return (): any => {
                        onmessage({
                            type: 'groupend'
                        });
                        return Reflect.apply(method, target, []);
                    };
                }
                case 'table': {
                    // TODO: https://developer.mozilla.org/en-US/docs/Web/API/console/table_static#specifications
                    // Parse the table, and if unable to use console.log as a fallback.
                    return (tabularData: any, properties: any): any => {
                        onmessage({
                            type: 'log',
                            data: [tabularData, properties]
                        });
                        return Reflect.apply(method, target, [tabularData, properties]);
                    };
                }
                case 'trace': {
                    onmessage({
                        type: 'unimplemented',
                        prop
                    });
                    return method;
                }
                default: {
                    onmessage({
                        type: 'invalid',
                        prop
                    });
                    return method;
                }
            }
        }
    });
}
